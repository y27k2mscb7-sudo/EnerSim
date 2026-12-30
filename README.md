# EnerSim

[Energy-System-Rechner öffnen](EnerSim.html)

## Lokal starten

Das gesamte Repository herunterladen und entpacken. Öffne `EnerSim.html` in einem aktuellen Browser. Die Ordner `css`, `js`, `data` und `vendor` müssen neben der HTML-Datei liegen. Die App benötigt weder einen Build noch einen Anwendungsserver.

## Aufbau

- `index.html` leitet auf GitHub Pages zur App weiter und erhält Direktlinks.
- `EnerSim.html` enthält die Seitenstruktur und legt die Ladereihenfolge der klassischen Skripte fest. Sie teilen sich einen globalen Gültigkeitsbereich und funktionieren auch über lokale Dateipfade.
- `css/enersim.css` enthält Layout, Farben und responsive Regeln.
- `js/form.js`, `inputs.js`, `location.js` und `hardware.js` erzeugen und steuern die Eingaben.
- `js/profiles.js`, `simulation.js`, `hems.js`, `tariffs.js` und `costs.js` berechnen Lastprofile, Energiebilanzen und Wirtschaftlichkeit.
- `js/landing.js`, `app.js`, `results.js`, `house.js` und `report.js` steuern Startseite, Navigation, Ergebnisse, 3D-Modell und PDF.
- `data/` enthält Kartengeometrie, Gerätelisten und Strompreise. `vendor/` enthält Three.js mit Lizenz.

## Daten und Ergebnisse

`js/storage.js` speichert Formulareingaben im lokalen Browserprofil. Auf gemeinsam genutzten Geräten nach der Nutzung die Eingaben zurücksetzen. PDF-Berichte und persönliche Projektdaten gehören nicht ins Repository.

EnerSim simuliert Photovoltaik, Speicher, Haushaltsgeräte, Wärmepumpen und E-Mobilität. Im HEMS-Vergleich siehst du die jährlichen Kostenbeiträge einzelner Steuerfunktionen. Der Bericht lässt sich als PDF exportieren.

Die Ergebnisse beruhen auf Modellannahmen und lokal gespeicherten Gerätelisten. Prüfe vor einer Investition die aktuellen Tarife, Firmwarestände und Gerätefreigaben.
