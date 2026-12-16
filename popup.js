// Änderungsliste: wird aus der externen Datei aenderungsarten.json geladen,
// damit sie ohne Eingriff in den Code angepasst werden kann.
let AENDERUNGSARTEN = {};

async function loadAenderungsarten() {
  const response = await fetch(chrome.runtime.getURL("aenderungsarten.json"));
  if (!response.ok) {
    throw new Error("aenderungsarten.json konnte nicht geladen werden.");
  }
  let parsed;
  try {
    parsed = await response.json();
  } catch (e) {
    throw new Error(
      "aenderungsarten.json ist kein gültiges JSON (Komma oder Anführungszeichen prüfen)."
    );
  }
  const result = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key.startsWith("_")) continue; // Hinweise/Kommentare
    const code = parseInt(key, 10);
    if (!Number.isNaN(code) && typeof value === "string" && value.trim()) {
      result[code] = value.trim();
    }
  }
  AENDERUNGSARTEN = result;
}

function trimNum(value) {
  const trimmed = String(value).replace(/^0+/, "");
  return trimmed || "0";
}

function formatAlkisId(raw) {
  let core = String(raw).replace(/_/g, "");
  if (core.length < 11) {
    return String(raw);
  }
  core = core.slice(2);
  const g = trimNum(core.slice(0, 4));
  const f = trimNum(core.slice(4, 7));
  const z = trimNum(core.slice(7, 12));
  let n = core.length >= 16 ? core.slice(12, 16) : "";
  n = n === "" || n === "0000" ? "____" : trimNum(n);
  return `${g}-${f}-${z}/${n}`;
}

function nodeId(raw) {
  return "N" + String(raw).replace(/[^A-Za-z0-9_]/g, "_");
}

function edgeLabel(endValue) {
  if (endValue === null || endValue === undefined) {
    return "";
  }
  const value = String(endValue).trim();
  if (!value) {
    return "";
  }

  // ALKIS-Zeitstempel ab 2015
  const isoMatch = value.match(/^(\d{4})-\d{2}-\d{2}/);
  if (isoMatch && parseInt(isoMatch[1], 10) >= 2015) {
    return isoMatch[1];
  }

  // Reines Jahr ab 2015
  const yearMatch = value.match(/^(\d{4})$/);
  if (yearMatch && parseInt(yearMatch[1], 10) >= 2015) {
    return yearMatch[1];
  }

  // Historisches Format: Jahr/Fortführungsnummer-Änderungsart
  const legacyMatch = value.match(/^(\d{4})\/(\d+)-(\d{2})$/);
  if (legacyMatch) {
    if (parseInt(legacyMatch[1], 10) >= 2015) {
      return legacyMatch[1];
    }
    const code = parseInt(legacyMatch[3], 10);
    const meaning = AENDERUNGSARTEN[code];
    // FIX: fehlendes $ vor {meaning}
    return meaning ? `${value} – ${meaning}` : value;
  }

  return value;
}

function mermaidText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/\|/g, "&#124;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, " ");
}

function buildMermaid(data) {
  const lines = [
    "%%{init: {'flowchart': {'defaultRenderer': 'elk'}} }%%",
    "flowchart TB",
  ];
  const edges = [];
  const nodes = new Set();

  function addNode(raw) {
    const nid = nodeId(raw);
    if (!nodes.has(nid)) {
      const label = mermaidText(formatAlkisId(raw));
      lines.push(`${nid}["${label}"]`);
      nodes.add(nid);
    }
    return nid;
  }

  const folge = Array.isArray(data.folge) ? data.folge : [];
  for (const entry of folge) {
    const current = entry.fsk;
    if (!current) continue;

    const currentId = addNode(current);
    const label = mermaidText(edgeLabel(entry.end || ""));

    const nachfolger = Array.isArray(entry.nachfolger) ? entry.nachfolger : [];
    for (const successor of nachfolger) {
      const successorId = addNode(successor);
      if (label) {
        edges.push(`${currentId} -->|"${label}"| ${successorId}`);
      } else {
        edges.push(`${currentId} --> ${successorId}`);
      }
    }

    const vorgaenger = Array.isArray(entry.vorgaenger) ? entry.vorgaenger : [];
    for (const predecessor of vorgaenger) {
      const predecessorId = addNode(predecessor);
      if (label) {
        edges.push(`${predecessorId} -->|"${label}"| ${currentId}`);
      } else {
        edges.push(`${predecessorId} --> ${currentId}`);
      }
    }
  }

  lines.push(...edges);
  lines.push(
    "classDef active fill:#198c19,stroke:#333,stroke-width:2px,font-weight:bold;"
  );

  const aktuell = Array.isArray(data.aktuell) ? data.aktuell : [];
  for (const active of aktuell) {
    lines.push(`class ${nodeId(active)} active;`);
  }

  return lines.join("\n");
}

// Startet einen Download und liefert die Download-ID zurück, sobald er fertig ist.
function downloadText(text, filename) {
  return new Promise((resolve, reject) => {
    // application/octet-stream verhindert, dass Chrome .txt anhängt
    const blob = new Blob([text], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);

    chrome.downloads.download({ url, filename, saveAs: true }, (downloadId) => {
      if (chrome.runtime.lastError) {
        URL.revokeObjectURL(url);
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      const listener = (delta) => {
        if (delta.id !== downloadId || !delta.state) return;
        if (delta.state.current === "complete") {
          chrome.downloads.onChanged.removeListener(listener);
          URL.revokeObjectURL(url);
          resolve(downloadId);
        } else if (delta.state.current === "interrupted") {
          chrome.downloads.onChanged.removeListener(listener);
          URL.revokeObjectURL(url);
          reject(new Error("Download unterbrochen."));
        }
      };
      chrome.downloads.onChanged.addListener(listener);
    });
  });
}

// Legt das Diagramm kurzzeitig im Session-Speicher ab und öffnet den Viewer in einem neuen Tab.
async function openViewer(mmd, name) {
  const id = "diagram_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
  await chrome.storage.session.set({ [id]: { mmd, name } });
  await chrome.tabs.create({
    url: chrome.runtime.getURL("viewer.html") + "?id=" + encodeURIComponent(id),
  });
}

// mode: "mmd" | "json+mmd" | "view" | "mmd+view"
async function convert(mode) {
  const statusEl = document.getElementById("status");
  const buttons = document.querySelectorAll("button");
  buttons.forEach((b) => (b.disabled = true));
  statusEl.className = "";
  statusEl.textContent = "Lese Daten aus dem Tab...";

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    const injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.body.innerText,
    });

    const rawText = injectionResults[0]?.result;
    if (!rawText) {
      throw new Error("Kein Text auf der Seite gefunden.");
    }

    let data;
    try {
      data = JSON.parse(rawText);
    } catch (e) {
      throw new Error("Die geöffnete Seite enthält kein gültiges JSON.");
    }

    if (!data.folge && !data.aktuell) {
      throw new Error(
        "Das JSON scheint keine ALKIS-Flurstücksdaten ('folge'/'aktuell') zu enthalten."
      );
    }

    const mermaidOutput = buildMermaid(data);

    let baseName = "alkis_historie";
    if (Array.isArray(data.aktuell) && data.aktuell.length > 0) {
      const cleanId = formatAlkisId(data.aktuell[0]).replace(
        /[\/\\:*?"<>|]/g,
        "-"
      );
      baseName = `Flurstueck_${cleanId}`;
    }

    if (mode === "json+mmd") {
      await downloadText(rawText, `${baseName}.json`);
    }
    if (mode === "mmd" || mode === "json+mmd" || mode === "mmd+view") {
      await downloadText(mermaidOutput, `${baseName}.mmd`);
    }
    if (mode === "view" || mode === "mmd+view") {
      await openViewer(mermaidOutput, baseName);
    }

    statusEl.className = "success";
    statusEl.textContent = {
      mmd: `Fertig! "${baseName}.mmd" gespeichert.`,
      "json+mmd": `Fertig! "${baseName}.json" und "${baseName}.mmd" gespeichert.`,
      view: "Diagramm in neuem Tab geöffnet.",
      "mmd+view": `"${baseName}.mmd" gespeichert und Diagramm in neuem Tab geöffnet.`,
    }[mode];
  } catch (err) {
    statusEl.className = "error";
    statusEl.textContent = /cancel/i.test(err.message)
      ? "Abgebrochen."
      : "Fehler: " + err.message;
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

document.getElementById("convertBtn").addEventListener("click", () => convert("mmd"));
document.getElementById("convertJsonBtn").addEventListener("click", () => convert("json+mmd"));
document.getElementById("viewBtn").addEventListener("click", () => convert("view"));
document.getElementById("downloadViewBtn").addEventListener("click", () => convert("mmd+view"));
