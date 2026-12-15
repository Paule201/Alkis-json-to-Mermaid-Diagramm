import json, os, re, hashlib
meta = json.load(open("meta.json"))
pk = {}
for f, info in meta["outputs"]["ext/viewer.bundle.js"]["inputs"].items():
    m = re.search(r"node_modules/((?:@[^/]+/)?[^/]+)", f)
    if m:
        pk[m.group(1)] = 1

def repo(j):
    r = j.get("repository")
    u = r.get("url") if isinstance(r, dict) else r
    if not u:
        return j.get("homepage", "")
    u = re.sub(r"^git\+", "", u)
    u = re.sub(r"^git://", "https://", u)
    u = re.sub(r"^ssh://git@", "https://", u)
    u = re.sub(r"^git@github\.com:", "https://github.com/", u)
    u = re.sub(r"^github:", "https://github.com/", u)
    if re.fullmatch(r"[\w.-]+/[\w.-]+", u):
        u = "https://github.com/" + u
    u = re.sub(r"\.git$", "", u)
    return u

rows = []
for name in sorted(pk):
    d = os.path.join("node_modules", name)
    j = json.load(open(os.path.join(d, "package.json")))
    lic = j.get("license")
    texts = []
    for fn in sorted(os.listdir(d)):
        if re.match(r"(license|licence|copying|notice)", fn, re.I) and not fn.endswith((".mjs", ".js")):
            texts.append((fn, open(os.path.join(d, fn), encoding="utf-8", errors="replace").read().strip()))
    if not lic:  # khroma: Lizenz steht nur in der Lizenzdatei
        lic = "MIT" if any("MIT License" in t for _, t in texts) else "siehe Lizenztext"
    rows.append(dict(name=name, version=j["version"], license=lic, repo=repo(j), texts=texts))

L = []
L.append("# Hinweise zu Drittanbieter-Software\n")
L.append("Der eigene Code dieses Projekts steht unter der [MIT-Lizenz](LICENSE).\n")
L.append("Die Datei `viewer.bundle.js` ist ein **generiertes Bundle** (erzeugt mit esbuild aus `build/viewer-src.js`). "
         "Sie enthält die unten aufgeführten Open-Source-Bibliotheken, die jeweils unter ihren eigenen Lizenzen stehen. "
         "Die Liste wurde automatisch aus dem tatsächlichen Inhalt des Bundles erzeugt.\n")
L.append("## Wichtigste Komponenten\n")
L.append("| Komponente | Zweck | Lizenz |\n|---|---|---|")
L.append("| [Mermaid](https://github.com/mermaid-js/mermaid) | Rendern der Diagramme | MIT |")
L.append("| [@mermaid-js/layout-elk](https://github.com/mermaid-js/mermaid) | Anbindung des ELK-Layouts an Mermaid | MIT |")
L.append("| [elkjs](https://github.com/kieler/elkjs) | ELK-Layoutalgorithmus (JavaScript-Version des [Eclipse Layout Kernel](https://github.com/eclipse-elk/elk)) | EPL-2.0 oder GPL-3.0-or-later |")
L.append("| [DOMPurify](https://github.com/cure53/DOMPurify) | Bereinigung des erzeugten SVG | MPL-2.0 oder Apache-2.0 |")
L.append("| [D3](https://github.com/d3/d3) (Module `d3-*`) | Darstellung und Interaktion | ISC bzw. BSD-3-Clause |\n")
L.append("## Hinweis zu elkjs / Eclipse Layout Kernel (EPL-2.0)\n")
L.append("elkjs wird wahlweise unter der Eclipse Public License 2.0 oder der GPL-3.0-or-later angeboten. "
         "In diesem Projekt wird elkjs **unverändert** und unter den Bedingungen der **EPL-2.0** weitergegeben. "
         "Die EPL-2.0 betrifft nur elkjs selbst, nicht den restlichen Code dieses Projekts.\n")
L.append("Den Quellcode von elkjs bzw. dem Eclipse Layout Kernel erhalten Sie hier:\n")
L.append("- elkjs: <https://github.com/kieler/elkjs>\n- Eclipse Layout Kernel: <https://github.com/eclipse-elk/elk>\n")
L.append("Der vollständige Lizenztext der EPL-2.0 ist unten im Abschnitt zu `elkjs` abgedruckt.\n")
L.append(f"## Alle im Bundle enthaltenen Pakete ({len(rows)})\n")
L.append("| Paket | Version | Lizenz |\n|---|---|---|")
for r in rows:
    L.append(f"| [{r['name']}]({r['repo']}) | {r['version']} | {r['license']} |" if r["repo"] else f"| {r['name']} | {r['version']} | {r['license']} |")
L.append("\n## Lizenztexte\n")
L.append("Die Texte stammen unverändert aus den jeweiligen Paketen. Identische Texte (z. B. Apache-2.0) sind nur einmal abgedruckt.\n")
seen = {}
for r in rows:
    L.append(f"<details>\n<summary><b>{r['name']}</b> {r['version']} – {r['license']}</summary>\n")
    if not r["texts"]:
        L.append("Keine Lizenzdatei im Paket enthalten; Lizenzangabe laut `package.json`.\n")
    for fn, t in r["texts"]:
        h = hashlib.sha256(t.encode()).hexdigest()
        if h in seen:
            L.append(f"`{fn}`: identisch mit dem Text bei **{seen[h]}**.\n")
        else:
            seen[h] = f"{r['name']} (`{fn}`)"
            L.append(f"`{fn}`\n\n````text\n{t}\n````\n")
    L.append("</details>\n")
open("THIRD-PARTY-NOTICES.md", "w", encoding="utf-8").write("\n".join(L))
print(len(rows), "Pakete;", round(os.path.getsize("THIRD-PARTY-NOTICES.md")/1024), "KB")
