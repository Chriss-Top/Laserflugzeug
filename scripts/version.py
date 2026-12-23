#!/usr/bin/env python3
"""Neue Versionsnummer setzen. Vor jedem Veröffentlichen einmal aufrufen:

    python3 scripts/version.py        (eins weiter)
    python3 scripts/version.py 12     (bestimmte Nummer)

Ändert index.html (Anzeige und ?v= an allen Dateien, damit kein Browser alte
Dateien weiterbenutzt) und version.json (danach sucht das Spiel beim Start).
"""
import json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
seite = root / "index.html"
html = seite.read_text(encoding="utf-8")
alt = int(re.search(r'data-v="(\d+)"', html).group(1))
neu = int(sys.argv[1]) if len(sys.argv) > 1 else alt + 1
html = re.sub(r'data-v="\d+"', f'data-v="{neu}"', html)
html = re.sub(r'<small id="ver">[^<]*</small>', f'<small id="ver">Version {neu}</small>', html)
html = re.sub(r'((?:src|href)="(?:js/[\w-]+\.js|style\.css))(?:\?v=\d+)?"', rf'\1?v={neu}"', html)
seite.write_text(html, encoding="utf-8")
(root / "version.json").write_text(json.dumps({"version": neu}) + "\n", encoding="utf-8")
print("Version", neu)
