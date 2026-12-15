import mermaid from "mermaid";
import elkLayouts from "@mermaid-js/layout-elk";

mermaid.registerLayoutLoaders(elkLayouts);
mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "dark",
  flowchart: { htmlLabels: true, curve: "basis" },
});

const $ = (id) => document.getElementById(id);
const stageEl = $("stage");
const canvasEl = $("canvas");

let scale = 1, tx = 0, ty = 0;
let svgEl = null;
let currentName = "diagramm";

function controls(on) {
  ["fit", "plus", "minus", "actual", "export"].forEach((id) => ($(id).disabled = !on));
}
function setStatus(text, isError) {
  $("status").textContent = text;
  $("dot").classList.toggle("err", !!isError);
}
function showError(msg) {
  $("error").textContent = msg;
  $("error").style.display = "block";
  setStatus("Darstellung fehlgeschlagen.", true);
}

function applyTransform() {
  canvasEl.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
}
function fit() {
  if (!svgEl) return;
  const w = parseFloat(svgEl.getAttribute("width"));
  const h = parseFloat(svgEl.getAttribute("height"));
  const sw = stageEl.clientWidth, sh = stageEl.clientHeight;
  const fitAll = Math.min(sw / w, sh / h) * 0.95;
  if (fitAll >= 0.5 || h <= w) {
    // Diagramm passt noch gut lesbar komplett ins Fenster
    scale = Math.min(fitAll, 1.5);
    tx = (sw - w * scale) / 2;
    ty = (sh - h * scale) / 2;
  } else {
    // Sehr hohes/großes Diagramm: auf Breite einpassen, mindestens 50 %, oben beginnen
    scale = Math.max(Math.min((sw / w) * 0.95, 1.5), 0.5);
    tx = (sw - w * scale) / 2;
    ty = 16;
  }
  applyTransform();
}
function zoomAt(factor, cx, cy) {
  const ns = Math.min(Math.max(scale * factor, 0.05), 20);
  tx = cx - ((cx - tx) / scale) * ns;
  ty = cy - ((cy - ty) / scale) * ns;
  scale = ns;
  applyTransform();
}
const center = () => [stageEl.clientWidth / 2, stageEl.clientHeight / 2];

stageEl.addEventListener("wheel", (e) => {
  e.preventDefault();
  const r = stageEl.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
stageEl.addEventListener("dblclick", (e) => {
  const r = stageEl.getBoundingClientRect();
  zoomAt(1.5, e.clientX - r.left, e.clientY - r.top);
});

let drag = null;
stageEl.addEventListener("mousedown", (e) => {
  drag = { x: e.clientX - tx, y: e.clientY - ty };
  stageEl.classList.add("dragging");
});
window.addEventListener("mouseup", () => {
  drag = null;
  stageEl.classList.remove("dragging");
});
window.addEventListener("mousemove", (e) => {
  if (!drag) return;
  tx = e.clientX - drag.x;
  ty = e.clientY - drag.y;
  applyTransform();
});
$("plus").onclick = () => zoomAt(1.25, ...center());
$("minus").onclick = () => zoomAt(1 / 1.25, ...center());
$("fit").onclick = fit;
$("actual").onclick = () => zoomAt(1 / scale, ...center());
$("export").onclick = () => {
  if (!svgEl) return;
  const c = svgEl.cloneNode(true);
  c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const blob = new Blob([new XMLSerializer().serializeToString(c)], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = currentName + ".svg";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};
window.addEventListener("resize", fit);

async function load() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id) return showError("Keine Diagramm-ID in der URL.");
  const stored = await chrome.storage.session.get(id);
  const entry = stored[id];
  if (!entry) {
    return showError(
      "Das Diagramm ist nicht mehr verfügbar (Browser wurde neu gestartet?).\nBitte erneut über die Erweiterung öffnen."
    );
  }
  currentName = entry.name;
  $("filename").textContent = entry.name;
  document.title = entry.name + " · ALKIS Mermaid Viewer";
  try {
    const { svg } = await mermaid.render("diagram", entry.mmd);
    canvasEl.innerHTML = svg;
    svgEl = canvasEl.querySelector("svg");
    const vb = svgEl.viewBox.baseVal;
    // Feste Pixelgröße = Mermaid-Originalgröße, damit 100 % wirklich lesbar ist
    svgEl.setAttribute("width", vb.width);
    svgEl.setAttribute("height", vb.height);
    svgEl.style.maxWidth = "none";
    svgEl.style.width = vb.width + "px";
    svgEl.style.height = vb.height + "px";
    $("filesub").textContent = "Diagramm erfolgreich geladen";
    setStatus("Diagramm geladen.");
    controls(true);
    requestAnimationFrame(fit);
  } catch (err) {
    showError("Fehler beim Darstellen:\n" + (err && err.message ? err.message : err));
  }
}
load();
