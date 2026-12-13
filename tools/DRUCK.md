# Druck bei Peterprint – gespeicherte Konfiguration

**Bestellung:** peterprint.de → Spielkarten / Kartensets, Pokerkarte **63 × 88 mm**, beidseitig vollfarbig,
**Ecken 5 mm** (10 mm würde die Rahmenecken anschneiden), Papier 350 g Sulfatkarton (Empfehlung von Peterprint).
Set-Größe = Anzahl der Karten in der PDF (aktuell 188 Spielkarten + 4 Merkkarten = **192**).

**Druckdaten (Vorgaben Peterprint „Kartensets drucken“):**
- eine PDF, Einzelseiten, Reihenfolge Vorderseite 1, Rückseite 1, Vorderseite 2, Rückseite 2 …
- 3 mm Beschnitt rundum → Seite 69 × 94 mm, TrimBox 63 × 88 mm
- 3 mm Sicherheitsabstand: Edition „FH1 ★“ und Kartennummer stehen deshalb bei y = 1036 px (look.js)
- nur CMYK, max. 250 % Farbauftrag, mind. 300 ppi, PDF/X-1a:2001
- Rückseite je Kartentyp (Held, Tür, Schatz, Ereignis), Mehrfachkarten werden wiederholt

**Erzeugen (Claude oder lokal):**
1. `python3 -m http.server 8765` im Repo starten
2. `node tools/druck_render.js <playwright> druck_karten` – rendert alle Karten in voller Qualität
3. `python3 tools/druck_pdf.py druck_karten druck_tmp "Family Heroes Kartenset Peterprint.pdf"`

Die PDF (~120 MB) liegt nicht im Repo.
