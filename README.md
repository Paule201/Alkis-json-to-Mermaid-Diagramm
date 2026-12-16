# ALKIS JSON → Mermaid

Chrome-Erweiterung, die ALKIS-Flurstückshistorie als JSON direkt aus dem geöffneten Browser-Tab liest und daraus ein Mermaid-Flussdiagramm (`.mmd`) erzeugt.

Diese Erweiterung wurde in guter Zusammenarbeit mit Claude.ai erstellt. 

## Funktionen

- Liest den Text des aktiven Tabs und parst ihn als JSON
- Erzeugt ein Mermaid-Flowchart (`flowchart TB`, ELK-Renderer) der Flurstückshistorie
- Kanten zeigen Vorgänger-→-Nachfolger-Beziehungen, beschriftet mit Jahr bzw. Änderungsart
- Aktuelle Flurstücke werden grün hervorgehoben
- Flurstückskennzeichen werden lesbar formatiert (`Gemarkung-Flur-Zähler/Nenner`, fehlender Nenner als `____`)
- Vier Optionen:
  - **Diagramm in neuem Tab anzeigen** (nichts wird heruntergeladen; Zoom per Mausrad/Doppelklick, Verschieben per Ziehen, SVG-Export)
  - **Speichern (.mmd) & in neuem Tab anzeigen**
  - **Nur Diagramm (.mmd) speichern**
  - **JSON + Diagramm (.json + .mmd) speichern**
- Dateien werden über den Browser-Dialog "Speichern unter" abgelegt (kein automatisches Speichern, der Explorer wird nicht automatisch geöffnet)
- Der Dateiname wird automatisch aus dem aktuellen Flurstück generiert, z. B. `Flurstueck_1234-5-67/____.mmd` (unzulässige Zeichen werden durch `-` ersetzt)


> [!IMPORTANT]
> Die hinterlegten Nummern in der **popup.js** -Datei sind Beispiel Zahlen und Änderungen. Bitte überprüfe, welche damals in deinem Katasteramt genutzten Zahlen und Änderungsgründe genutzt wurden.
> Passe daraufhin die Tabelle in den ersten Zeilen der **popup.js** Datei an.


## Installation (Entwicklermodus)

1. Repository klonen oder als ZIP herunterladen und entpacken
2. In Chrome `chrome://extensions` öffnen
3. Oben rechts den **Entwicklermodus** aktivieren
4. **Entpackte Erweiterung laden** wählen und den Projektordner auswählen

## Verwendung

1. Die ALKIS-JSON-Antwort im Browser-Tab öffnen (die Seite muss reines JSON anzeigen)
2. Auf das Erweiterungs-Icon klicken
3. Eine der vier möglichen Speicher- und Anzeigeoptionen wählen.

## Ist diese Erweiterung etwas für dich?
 
Wenn du mit ALKIS-Flurstücksdaten arbeitest und nachvollziehen willst, wie ein Flurstück entstanden ist, dann ja. Das gilt zum Beispiel für:
 
- Mitarbeitende in Vermessungs- und Katasterämtern
- Öffentlich bestellte Vermessungsingenieure
- Geodaten- und GIS-Fachleute
- Notare sowie Immobilien- und Bauverwaltungen
- Entwickler, die mit ALKIS-JSON arbeiten
 
Die Erweiterung macht aus dem JSON mit einem Klick ein übersichtliches Diagramm. Es zeigt, welche Flurstücke durch Zerlegung oder Verschmelzung auseinander hervorgegangen sind. Du brauchst dafür keine eigenen Skripte.

## Erwartetes JSON-Format

```json
{
  "aktuell": ["<Flurstückskennzeichen>"],
  "folge": [
    {
      "fsk": "<Flurstückskennzeichen>",
      "end": "<Zeitstempel oder Jahr/Nummer-Änderungsart>",
      "vorgaenger": ["<Flurstückskennzeichen>"],
      "nachfolger": ["<Flurstückskennzeichen>"]
    }
  ]
}
```

Es muss mindestens `folge` oder `aktuell` vorhanden sein, sonst meldet die Erweiterung einen Fehler.

## Beschriftung der Verknüpfungen

| Wert in `end` | Anzeige |
|---|---|
| ISO-Datum ab 2015 (`2019-05-03…`) | Jahr (`2019`) |
| Reines Jahr ab 2015 | Jahr |
| `Jahr/Nummer-Code` vor 2015 | z. B. `2008/123-11 – Zerlegung` |
| Sonstiger Text | unverändert |

Bekannte Änderungsarten aus der ALB-Zeit: 11 Zerlegung, 12 Sonderung, 15/16 Verschmelzung, 20 Grenzherstellung, 41 Einführung eines neuen Flurstückes, 45 Umgemarkung, 46 Interne Veränderung, 51 Flächenänderung, 52 Beschreibung, 53 Lagebezeichnung, 54 Nutzungsarten, 56 Zusätzliche Angaben, 57 Eintragung von Verfahren.

## Diagramm ansehen

Die Erweiterung enthält einen eigenen Viewer (Mermaid + ELK-Layout, lokal gebündelt, keine externen Server). Alternativ lässt sich eine gespeicherte `.mmd`-Datei z. B. öffnen mit:

- [Mermaid Live Editor](https://mermaid.live)
- Nutzung des Diagrammes in der Nextcloud, zum Verteilen der Informationen an Dritte.
- VS Code mit einer Mermaid-Preview-Erweiterung
- jedem Tool, das Mermaid mit ELK-Layout unterstützt

## Berechtigungen

| Berechtigung | Zweck |
|---|---|
| `activeTab` | Zugriff auf den aktuell geöffneten Tab nach Klick auf die Erweiterung |
| `scripting` | Auslesen des Seitentexts |
| `downloads` | Speichern der Dateien |
| `storage` | Kurzzeitige Übergabe des Diagramms an den Viewer-Tab (Session-Speicher, wird beim Schließen des Browsers gelöscht) |

Es werden keine Daten an externe Server gesendet, die gesamte Verarbeitung läuft lokal im Browser.

## Funktioniert in überprüften Browsern

| Browser | Status | 
|---|---|             
| Chrome | ✅ |    
| Edge | ✅ |
| Firefox | ⌛ |

## Projektstruktur

```
manifest.json   Erweiterungs-Manifest
popup.html      Oberfläche des Popups
popup.js        Parsing, Mermaid-Erzeugung, Download, Öffnen des Viewers
viewer.html     Viewer-Seite (neuer Tab)
viewer.bundle.js  Gebündelter Viewer inkl. Mermaid + ELK (generiert)
build/          Quellcode des Viewers, Build-Konfiguration, Skript für die Notices
THIRD-PARTY-NOTICES.md  Lizenzen der gebündelten Bibliotheken
```

## Viewer neu bauen (nur bei Änderungen am Viewer oder Mermaid-Update)

```
cd build
npm install
npm run build
```

`viewer.bundle.js` ist gebündelter Mermaid-Code (ca. 6 MB) und wird nicht von Hand bearbeitet.

# Credits

  * Kataster-, Vermessungs- und Liegenschaftsamt der Hanse- und Universitätsstadt Rostock
  * Gemini
  * Claude.ai

## Firefox

> [!WARNING]
> Das Plugin wurde für Chrome entwickelt und funktioniert damit in fast allen auf Chromium basierenden Browsern.
> Firefox lädt nur local laufende Plugins nur für eine session, sodass das Plugin bei jedem Firefox Neustart neu in den Browser geladen werden müsste.
> Das Erstellen einer Offizial App für Firefox um eine key für den Store zu erhalten wird der aktuellen Menge der Benutzer nicht gerechtfertigt.
> Aus diesen Gründen ist der Reales für Firefox bis jetzt auf Eis gelegt.,  


## Lizenz

Dieses Projekt steht unter der [MIT-Lizenz](LICENSE).

Die Erweiterung enthält gebündelte Open-Source-Bibliotheken (u. a. Mermaid und den ELK-Layouter, dieser unter EPL-2.0) mit eigenen Lizenzen. Details und Lizenztexte: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Copyright (c) 2026 Paule201
