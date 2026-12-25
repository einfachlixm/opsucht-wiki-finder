# OPSUCHT Wiki Finder

Eine kostenlose, statische Suchwebsite für das öffentliche OPSUCHT-Wiki. Die Website enthält keine KI und benötigt keinen API-Key.

## Funktionen
- Volltextsuche über die vom Wiki aus der Übersicht erreichbaren Artikel
- Suche nach Begriffen und Paragraphen (z. B. `Griefing`, `§5.4.2`)
- Treffer mit Textausschnitt und Link zum Originalartikel
- Filter für Regelwerk, Welten, Jobs, Wirtschaft, Community und weitere Bereiche
- Suchindex wird über GitHub Actions wöchentlich und manuell aktualisiert

> Fanprojekt, nicht offiziell von OPSUCHT. Die Originalseiten sind maßgeblich. Inhalte und Regeln können sich ändern.

## Kostenlos veröffentlichen

1. Melde dich bei GitHub an und erstelle ein **neues öffentliches Repository** namens `opsucht-wiki-finder`.
2. Entpacke dieses ZIP-Archiv und lade **alle enthaltenen Dateien und Ordner** in das Repository hoch. Wichtig: Der Ordner `.github` muss mit hochgeladen werden.
3. Öffne **Settings → Pages**.
4. Unter **Build and deployment → Source** wähle **GitHub Actions**.
5. Öffne **Actions → Update Wiki Search Index and publish** und starte **Run workflow**.
6. Warte, bis der Workflow erfolgreich abgeschlossen ist. Er crawlt das Wiki, erstellt `docs/index.json` und veröffentlicht anschließend die Website.
7. Unter **Settings → Pages** findest du danach den Link zu deiner Website. Er sieht ungefähr so aus: `https://DEIN-GITHUB-NAME.github.io/opsucht-wiki-finder/`.

## Index aktualisieren
- Automatisch einmal pro Woche.
- Sofort manuell über **Actions → Update Wiki Search Index → Run workflow**.

## Lokal testen
Im Repository-Ordner:
```bash
python -m pip install -r requirements.txt
python crawler.py
python -m http.server 8000 --directory docs
```
Dann `http://localhost:8000` öffnen.

## Hinweise
- Der Crawler startet bei `https://wiki.opsucht.net/uebersicht/`, folgt internen Wiki-Links und begrenzt die Zahl der Seiten.
- `robots.txt` wird beachtet; zwischen Abrufen liegt eine Pause.
- Falls das Wiki seine HTML-Struktur oder URL ändert, muss eventuell `crawler.py` angepasst werden.
- GitHub Pages ist kostenlos für öffentliche Repositories. GitHub-Kontoeinstellungen und Nutzungsbedingungen können sich ändern.
