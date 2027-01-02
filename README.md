# Energy Simulation Tool

[Energy-System-Rechner öffnen](EnerSim.html)

## Lokal starten

Das gesamte Repository herunterladen und entpacken. Öffne `index.html` in einem aktuellen Browser. Die Ordner `css`, `js`, `data` und `vendor` müssen neben der HTML-Datei liegen. Die App benötigt weder einen Build noch einen Anwendungsserver.

## Aufbau

- `index.html` ist die Startseite. Alte Direktlinks bleiben erhalten.
- Vorlagen und Inhalte liegen in `scripts/site/`. Nach Änderungen erzeugt `python3 scripts/build-site.py` die Startseite, alle Unterseiten, `EnerSim.html` und die Sitemap neu. Die erzeugten Dateien mit einchecken.
- Für lokale Tests mit den gleichen Verzeichnispfaden wie auf GitHub Pages im Projektordner `python3 -m http.server 8000` starten und http://localhost:8000/ öffnen.
- `EnerSim.html` enthält die Seitenstruktur und legt die Ladereihenfolge der klassischen Skripte fest. Sie teilen sich einen globalen Gültigkeitsbereich und funktionieren auch über lokale Dateipfade.
- `css/enersim.css` enthält Layout, Farben und responsive Regeln.
- `js/form.js`, `inputs.js` und `location.js` erzeugen und steuern die Eingaben.
- `js/profiles.js`, `simulation.js`, `hems.js`, `tariffs.js` und `costs.js` berechnen Lastprofile, Energiebilanzen und Wirtschaftlichkeit.
- `js/landing.js`, `app.js`, `results.js`, `house.js` und `report.js` steuern Startseite, Navigation, Ergebnisse, 3D-Modell und PDF.
- `data/` enthält Kartengeometrie, Gerätelisten und Strompreise. `vendor/` enthält Three.js mit Lizenz.

## Geführte Detailplanung

Standard und Experte verwenden dieselben Projektfelder. Das Überspringen eines optionalen Kapitels lässt den Aufruf über die Navigation zu. Die Vorschau verwendet denselben Zeitschritt wie die Detailplanung in einem Worker. Netzvorteile, HEMS und Wartung sind erst im Ergebnis vollständig verrechnet. Die Finanzierung und die Sensitivitäten sind separate Szenarien.

Bei einer neuen Sitzung lädt die Detailplanung die deutschlandweiten Datensätze nach der ersten Interaktion. Für Änderungen an den Bundeslandgrenzen mit `python3 scripts/build-map.py` die Übersicht neu erzeugen. Die ursprüngliche Detailkarte wird beim Zoomen geladen. Regressionsprüfungen stehen unter `scripts/test-*.cjs` und `scripts/test-site.py`.

Die lokale Ortssuche verwendet Gemeindegrenzen. Nur die aktivierte externe Adresssuche überträgt Suchtexte an Photon. Der gezielte Abruf von Luftbildern sendet den Kartenausschnitt an den gewählten WMS. Eigene Bilder werden lokal verarbeitet. Das Projekt speichert die übernommenen Flächen. Das Luftbild selbst wird nicht gespeichert.

## Daten und Ergebnisse

`js/storage.js` speichert Formulareingaben im lokalen Browserprofil. Auf gemeinsam genutzten Geräten nach der Nutzung die Eingaben zurücksetzen. PDF-Berichte und persönliche Projektdaten gehören nicht ins Repository.

Energy Simulation Tool simuliert Photovoltaik, Speicher, Haushaltsgeräte, Wärmepumpen und E-Mobilität. Im HEMS-Vergleich siehst du die jährlichen Kostenbeiträge einzelner Steuerfunktionen. Der Bericht lässt sich als PDF exportieren.

Die Ergebnisse beruhen auf Modellannahmen und lokal gespeicherten Gerätelisten. Prüfe vor einer Investition die aktuellen Tarife, Firmwarestände und Gerätefreigaben.

## Lokale Projektkonten

Unter „Meine Projekte“ ein Konto anlegen oder anmelden. Die aktuelle Planung im Rechner mit einem Namen speichern. Ein neuer Name legt eine Variante an. Die Markierungen in der Liste bestimmen die Spalten des Vergleichs. Der Vergleich verwendet die Ergebnisse zum Speicherzeitpunkt. Beim Öffnen berechnet Energy Simulation Tool das Projekt erneut.

Die Konten gelten für das aktuelle Browserprofil und die Website-Adresse. Projektdaten werden mit Web Crypto verschlüsselt, der Benutzername bleibt lokal lesbar. Das Passwort kann nicht zurückgesetzt werden. Löschen der Websitedaten entfernt auch die Konten. Es gibt keine Cloud-Sicherung. Der bisherige unverschlüsselte Gastentwurf bleibt separat bestehen. Bei angemeldetem Konto muss die Planung vor dem Neuladen oder Abmelden ausdrücklich gespeichert werden.

## Wetterdaten 2025

Quelle der bearbeiteten Messreihen ist der Deutsche Wetterdienst, Climate Data Center, [Global- und Diffusstrahlung](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/solar/) und [Lufttemperatur](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/air_temperature/historical/). Das Archivjahr entspricht den Strompreisen. Zum Aktualisieren aus dem Projektordner mit Python 3 und curl `python3 scripts/weather.py /tmp/dwd-cache-2025` ausführen. Für einen frischen Download ein leeres Cache-Verzeichnis verwenden. Nur die aufbereiteten Stundenwerte gehören ins Repository.

Die App nutzt 34 Stationen mit beiden Messreihen, höchstens 950 m Höhe und mindestens 90 % gemeinsamen gültigen Stunden. Je Stunde werden die drei nächsten verfügbaren Stationen mit inverser quadratischer Entfernung gewichtet. Ab 160 km Entfernung zur nächsten Station oder ohne verwendbares Datenpaket greift das gekennzeichnete Ersatzmodell. Es werden keine Standortdaten an den DWD übertragen.

Die Strahlung wird vom horizontalen Messfeld auf die Dachflächen umgerechnet. Das Modell nimmt 20 % Bodenreflexion, 14 % Systemverluste und einen linearen Temperaturkoeffizienten von −0,4 % pro Grad an. Lokale Verschattung, Schnee und Höhenunterschiede können Abweichungen verursachen. Im Modus „Feste JAZ“ gewichtet die stündliche Heizlast Temperaturdifferenzen unter 15 °C, 15 % werden als gleichmäßige Grundlast verteilt. Jahreswärmebedarf und JAZ bleiben Nutzereingaben. Das Wetterjahr ist keine Vorhersage.

### Wetter im 3D-Haus

Nach dem Wetterimport erzeugt `python3 scripts/conditions.py /tmp/dwd-cache-2025` die zusätzlichen Messreihen für 2025 aus [DWD CDC Bewölkung](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/cloudiness/historical/) und [DWD CDC Niederschlag](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/precipitation/historical/). Für beide Größen gilt die jeweils nächste verfügbare Station. Die Bewölkung wird, soweit möglich, aus den Beobachtungen zu Stundenbeginn und -ende gemittelt. Die Niederschlagsmenge gilt für die gesamte Stunde. Die Animation stellt keine minutengenaue Beobachtung dar.

DWD-Meldungen für flüssigen, festen und gemischten Niederschlag erscheinen als Regen, Schnee und Schneeregen. Bei unbekannter Form und positiver Menge verwendet die Anzeige eine markierte Schätzung anhand der Temperatur. Die Bewölkung beeinflusst die Darstellung, die PV-Berechnung nutzt weiterhin direkt die gemessene Strahlung.

## Netzbetreiber im Schritt § 14a

Die Standortmarkierung wird im Browser mit den Gemeindegebieten des [Energiewende-Dashboards von Matthias Bock](https://energiewende-dashboard.org/netzbetreiber/karte/) abgeglichen. Quelle der bearbeiteten Daten sind das Marktstammdatenregister der Bundesnetzagentur (30.09.2026) und die Verwaltungsgebiete VG250 © GeoBasis-DE / BKG 2025, [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0). Grundlage sind gemeldete Niederspannungsanschlüsse. Die Schätzung ist nicht adressgenau. Betreiber und Preisblatt bitte selbst prüfen.

Zur Aktualisierung die öffentlichen Dateien [Karte](https://energiewende-dashboard.org/netzbetreiber/karte/daten.js) und [Steckbriefe](https://energiewende-dashboard.org/netzbetreiber/karte_steckbriefe.js) herunterladen und mit `python3 scripts/operators.py /tmp/daten.js /tmp/karte_steckbriefe.js` aufbereiten. Die App speichert die bestätigte Auswahl getrennt von der Standortempfehlung.

## Preisblätter für § 14a EnWG

Stand 30.12.2026. Die [Abdeckung](data/coverage.csv) nennt je Betreiber und Jahr den Datenstatus und die Quelle. Die Werte stammen überwiegend aus der [Par14a-Database von the78mole](https://github.com/the78mole/Par14a-Database/tree/ba772981eaa491b27d492fc6e50c7f8f7035a932) unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Die automatischen Extraktionen sind nicht einzeln verifiziert. Ergänzt wurden weitere Originalpreisblätter. Die Zuordnung erfolgt über Betreiberkennungen. Nettoangaben werden mit 19 % auf Bruttowerte umgerechnet.

Die Tarifjahre gelten als Szenarien für das stündliche Profil 2025 in deutscher Ortszeit. Modul 2 verwendet die Differenz der Arbeitspreise abzüglich eines separat angegebenen Grundpreises (sonst Annahme 0 €). Modul 3 verteilt den Bezug gleichmäßig innerhalb der Stunde und berücksichtigt mehrere Zeitfenster je Quartal. Bei fehlenden Angaben bleibt die manuelle Eingabe mit ganzjährigen Zeitfenstern möglich. Alte Projekte mit Betreiber behalten ihre eigenen Werte, bis die Automatik aktiviert wird.

Die Website liest einen lokalen Datenstand. Zur Aktualisierung mit einem Checkout der Quelldaten und den oben genannten Steckbriefen `python3 scripts/price_sheets.py /pfad/zu/Par14a-Database /tmp/karte_steckbriefe.js` ausführen. Manuelle Ergänzungen im Skript und in `scripts/extra-prices.json` gegen neu hinzugekommene Quellen prüfen. Test mit `node scripts/test-prices.cjs`.

## Regionale Förderungen

Die Standortprüfung erfolgt lokal mit generalisierten Gemeindegrenzen. Nahe der Grenze ist die Adresse bei der Förderstelle zu prüfen. Die Programme in `js/regional.js` sind eine Auswahl mit Stand 30.12.2026 und verlinken auf die jeweiligen Förderstellen. Eine fehlende Regel erlaubt keinen Rückschluss auf die Förderfähigkeit. Verfügbare Budgets werden nicht live abgefragt. Für Frankfurt, Berlin und Regensburg gelten Modellannahmen. Stuttgart, Kleve, Konstanz und Dinslaken erfordern die Bestätigung weiterer Bedingungen. Manuelle Beträge über null ersetzen die jeweilige Schätzung und bleiben beim Standortwechsel erhalten.

Gemeindegrenzen VG250 vom 31.12.2025 © [BKG](https://www.bkg.bund.de) 2026 [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), [Datenquellen](https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf). Die [Shape-Dateien](https://daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_1231/aktuell/vg250_12-31.utm32s.shape.ebenen.zip) entpacken und mit pyproj und pyshp über `python3 scripts/municipalities.py /pfad/zu/VG250_GEM.shp` nach WGS84 umrechnen und komprimieren. Test mit `node scripts/test-regional.cjs`.

## Investitionsberater

Unter Wirtschaft gilt das Budget für den Eigenanteil nach Zuschüssen einschließlich Installation. Die Empfehlung ist ein eigenes Szenario und wird erst auf Wunsch übernommen. Die Nutzungsdauer und Strompreissteigerung folgen der Projektkalkulation. Bestandsgeräte bleiben erhalten. Nur als geplant aktivierte Wärmepumpen und Wallboxen werden als neue Investitionen geprüft. Verbleibende Heiz- und Ladekosten heben sich beim Vergleich mit dem Bestand für nicht ersetzte Geräte auf.

Die Suche in `js/advisor.js` testet PV und Speicher in diskreten Stufen bis jeweils 30 kWp bzw. 30 kWh, inklusive der eingegebenen Größe innerhalb der Grenzen. Die bestehende PV-Leistung wird vom kleineren Wert aus Dachgrenze und maximaler PV-Leistung abgezogen. Pro Kombination von Wärmepumpe, Wallbox und Speicher vorhanden/fehlend prüft der HEMS-Vergleich für die zwei nach Ziel besten finanzierbaren Varianten und den günstigsten Einstieg eine optimierte Betriebsweise. Alle zugelassenen Angebote verwenden dieselben Funktionen. Das Ergebnis ist eine Modellschätzung ohne Garantie für ein globales Optimum. Das Autarkieziel darf einen finanziellen Verlust ergeben. Bei den übrigen Zielen setzt eine Empfehlung einen positiven Saldo über die Laufzeit voraus.

## Angebotsprüfung

Unter `#angebote` werden bis zu acht PDF-Dateien (je 20 MB, 80 Seiten) im Browser ausgewertet. Text, Dateinamen und Angebotswerte werden weder an einen Analyseanbieter übermittelt noch als Projekt gespeichert. Die Texterkennung in `js/offers.js` arbeitet mit Mustern für Preise und Einheiten. Scans, verschlüsselte Dateien und unklare Fundstellen erfordern manuelle Eingaben. Angebotswerte müssen vor dem Vergleich bestätigt werden.

Ausgewertet werden Neuanlagen am Einfamilienhaus mit einer Dachfläche. Die Rangfolge folgt dem Saldo nach 20 Jahren gegenüber dem Bestand, nach Wartung, Zusatzkosten und eingetragenen Zuschüssen. Das Modell prüft die Dachfläche mit 21 % Modulwirkungsgrad. Die Wärmepumpenleistung ersetzt keine Heizlastprüfung. Nur Strombezug folgt der Preissteigerung. Preisgrenzen berücksichtigen preisabhängige Wartung bei festen Zuschüssen und Gebühren. Referenzfälle unter methodik/#referenzen und in scripts/test-economics.cjs. Speicher ohne neue PV und die automatische Bewertung von Garantien sind nicht abgedeckt.

Für die lokale Textauswertung wird [Mozilla PDF.js](https://github.com/mozilla/pdf.js) (Copyright 2024 Mozilla Foundation, [Apache 2.0](vendor/pdfjs-LICENSE.txt)) erst bei Dateiauswahl geladen. Die beiden Skripte wurden aus pdfjs-dist 6.5.438 (legacy/build, pdf.min.mjs und pdf.worker.min.mjs) mit esbuild 0.28.2 als IIFE mit den globalen Namen pdfjsLib und pdfjsWorker für die lokale Nutzung verpackt.

## Wärmepumpe im Stundenmodell

Neue Projekte verwenden das Stundenmodell in `js/thermal.js`. Alte Projekte ohne Modellangabe nutzen die feste JAZ. Angebote starten im Stundenmodell. Ein Wechsel ist im Schritt Wärmepumpe möglich.

Die Jahreswärme umfasst Raumwärme und Warmwasser. Der Gebäudezustand bestimmt die Heizgrenze (11 bis 17 °C). Die Verteilung nach Heizgradstunden respektiert den eingegebenen Jahreswert. Der COP wird über eine an A7/W35 kalibrierte Temperaturhub-Näherung geschätzt. Die maximale Heizleistung sinkt modellhaft um 1,2 % je Grad unter 7 °C. Abtauen mindert COP und Leistung um den eingestellten Spitzenwert bei 1 °C, linear auslaufend bis −5 und +7 °C. Warmwasser hat Vorrang. Ein unbegrenzter Heizstab deckt die Restlast. Die Abtauangabe schätzt den direkten Stromanteil ohne indirekten Heizstabeffekt.

Der Vergleich simuliert jede Maßnahme separat zur gleichen Basis mit vorhandener Batterie. Gebäude und Heizpuffer speichern nur PV-Überschuss für die nächsten 24 Stunden. Die Gebäudeverluste folgen dem aus Heizgradstunden geschätzten Wärmeverlustkoeffizienten und der wirksamen Speichermasse. Der Puffer verliert 1,5 % der Zusatzladung pro Stunde, zuzüglich vereinfachter Bereitschaftsverluste im Heizbetrieb. Die Vorschau kennt den künftigen Bedarf. Ein HEMS kann im Stundenmodell einen einstellbaren Anteil des PV-Überschusses zum Vorheizen nutzen. Rein preisbasierte Heizlastverschiebung gibt es nur bei fester JAZ.

Alle Kennlinien und Kostenvorgaben sind Modellannahmen. Die Rechnung ersetzt weder eine Heizlastberechnung noch eine Anlagenplanung mit Herstellerdaten. Regressionstest mit `node scripts/test-thermal.cjs`.

## Rechnungen und Messdaten

Der Abschnitt `#datenimport` liest Text-PDFs über das lokale PDF.js. Er schlägt aus Stromrechnungen Jahresverbrauch, Arbeitspreis und Grundpreis vor. Bei Gas und Öl wird die Nutzwärme aus Brennstoffmenge und einem überprüfbaren Wirkungsgrad geschätzt. Beim Energieausweis sind Wohnfläche und Bezugsfläche getrennt. Der Endenergiekennwert eignet sich nur bei passender Heizungsart und Bezugsfläche zur Umrechnung. Installateursangebote laufen durch die separate Angebotsprüfung. Scans ohne Text enthalten keine automatisch lesbaren Werte. Keine Eingabe wird ohne Bestätigung übernommen.

Für CSV eine Kopfzeile und chronologisch sortierte Viertelstunden des Marktjahres 2025 verwenden. Getrennte Datum- und Zeitspalten sind möglich. Beispiele mit fiktiven Intervallmengen:

```csv
Zeitstempel;Verbrauch kWh;PV kWh
01.01.2025 00:00;0,125;0
01.01.2025 00:15;0,140;0
```

Spalte, Einheit (kWh, Wh, mittlere kW oder W) und Intervallbeginn oder -ende bestätigen. Für Verbrauch und Erzeugung dieselbe Datei zweimal mit der jeweiligen Spalte einlesen. Nur nichtnegative Intervallwerte ohne Tausendertrennzeichen verwenden. Kumulative Zählerstände vorher differenzieren. Ortszeit gilt für Deutschland mit beiden Zeitumstellungen. ISO-Zeitstempel mit UTC-Versatz sind eindeutig. Im Herbst beide 02-Uhr-Stunden in zeitlicher Reihenfolge liefern. Lücken, Dubletten oder abweichende Zeiträume werden nicht aufgefüllt.

Der Rückblick verwendet nur die importierten Messreihen. Bei reinem Netzbezug wird keine PV abgezogen. Die Simulation startet mit leerem Speicher und vergleicht die Betriebskosten über genau den Importzeitraum. Der dynamische Preis ist der jeweilige DE-LU-Stundenwert zuzüglich Mehrwertsteuer und Aufschlag. Beim HEMS wird die Batterie für teurere Verbraucherintervalle der nächsten zwölf Stunden aus dem Netz geladen, begrenzt durch Leistung, Kapazität und Verluste. Die Vorschau kennt den zukünftigen Verbrauch und die Preise. Sie bildet eine mögliche Regelstrategie ab. Keine zusätzliche Geräteverschiebung, Investitionen, §14a-Entlastung oder Abregelung im Rückblick.

Vollständige Reihen mit 35.040 Werten können optional in die Detailplanung eingehen. Bei 15 Minuten werden die Einzelwerte verwendet, bei 60 Minuten die Stundensummen. PV-Erträge werden auf die eingegebene Wechselrichteranlagenleistung in kWp normiert. Die bestätigten Eingabefelder werden regulär gespeichert. Tests mit `node scripts/test-meter.cjs`.

### Messreihen im Projekt

Über „Mit Projekt speichern“ oder „Meine Projekte“ im Rechner werden die bestätigten Verbrauchs- und PV-Reihen samt Zeitraum, Verwendungsart und HEMS-Gebühr übernommen. Auch Teilzeiträume bleiben für den Rückblick erhalten. Die Originaldateien und ungeprüfte Importe werden nicht abgelegt. Im Gastentwurf sind keine Messreihen enthalten.

Jedes gespeicherte Projekt hat eine eigene verschlüsselte Kopie in IndexedDB. Der Verweis liegt im verschlüsselten Projektkonto. Beim Aktualisieren wird zuerst die neue Reihe gespeichert, beim Löschen wird die zugehörige Kopie entfernt. Projekte ohne Reihen bleiben lesbar. Passwort und dasselbe Browserprofil auf derselben Website sind erforderlich. Löschen der Websitedaten oder Verlust des Browserprofils führt zum Verlust der Projekte und Reihen. Es gibt keine Cloud-Sicherung.

## Bidirektionales Laden

Im Schritt Wallbox aktiviert „Bidirektionales Laden vergleichen“ einen separaten Stundenvergleich im Ergebnis und im PDF. Die reguläre Anlagenrechnung, der Investitionsberater und der Messdaten-Rückblick bleiben unverändert. V2H wird nur nach Bestätigung aller drei persönlichen Voraussetzungen in die Rangfolge aufgenommen. V2G ist ein optionaler Ausblick mit frei eingegebenem Erlös, Zeitfenster, Leistungslimit und Gebühren. Die App prüft keine konkreten Fahrzeugmodelle, Verträge oder Rechtsansprüche. [ADAC zu bidirektionalen Wallboxen](https://www.adac.de/rund-ums-haus/energie/versorgung/bidirektionale-wallbox/)

Alle Fälle berücksichtigen dieselbe Fahrenergie und Ladeverluste. Die Simulation beginnt bei der ersten Abfahrt mit der erforderlichen Reserve und endet vor der entsprechenden nächsten Jahresabfahrt. Fahrzeuge teilen sich eine Wallbox, haben gleiche Zeiten und werden als gemeinsamer Akku betrachtet. Die Reserve ist das Maximum aus dem gewünschten Abfahrtsladestand und der Energie für einen Fahrtag. Darüber hinaus lädt der Rechner nur PV-Überschüsse für den erwarteten Bedarf der nächsten 48 Stunden. Der Hausspeicher deckt Hauslast vor dem Auto. Erst danach kommt eine Netzeinspeisung aus dem Fahrzeug infrage. Die Steuerung ist eine vereinfachte Strategie ohne Garantie eines wirtschaftlichen Optimums. Für einen nicht geplanten Hausspeicher wird ein zusätzlicher 5-kWh-Speicher getestet. Ein vorhandener Speicher bleibt in allen Varianten bestehen.

Die Kosten sind veränderbare Beispiele. Der Vergleich zieht für eine ohnehin geplante Standardwallbox Material und Einbau von den Kosten der bidirektionalen Lösung ab. Er berücksichtigt Verschleiß pro zusätzlich entnommener kWh, Gebühren, Wartung und Stromsaldo bei konstanten Preisen. Test mit `node scripts/test-bidirectional.cjs`.

### Bidirektionales Laden im 3D-Haus

Bei aktivem Vergleich startet das Modell mit V2H. Die Szenarioauswahl schaltet zwischen der Hauptrechnung und den berechneten Varianten um. V2G erscheint bei aktivierter Zukunftsoption. Die Ladestandsanzeige zeigt die gespeicherte Energie am Stundenende und die Abfahrtsreserve. Bei mehreren Fahrzeugen gilt die Anzeige für den gesamten Fuhrpark. Der Fahrenergiebedarf wird bei der Abfahrt abgezogen. Die Leistungen sind Stundenmittel. Die Sprungtasten suchen im Modelljahr die nächste passende Stunde. Die jährlichen Werte für Auto, Haus und Zähler passen sich dem Szenario an. Das Szenario ändert nur die 3D-Ansicht.

### Ladestand im Tagesverlauf

Direkt unter dem Haus zeigt das Diagramm die Ladestände am Ende jeder Modellstunde in Prozent der nutzbaren Kapazität und in kWh. Beide Kurven folgen der 3D-Szenarioauswahl. Tippen, Ziehen und die Pfeiltasten pausieren die Wiedergabe und setzen die gemeinsame Simulationszeit. Ein Klick auf die Legende blendet einzelne Kurven aus. Die Stundenachse berücksichtigt die deutsche Zeitumstellung 2025.

Die Vergleichsvarianten verwenden die gespeicherten Zustände beider Akkus aus der Stundenbilanz. Bei geplanter neuer Batterie ohne Bestand startet die 3D-Ansicht im kombinierten V2H-Szenario. Die Hauptrechnung ohne bidirektionales Laden schätzt den Fahrzeugladestand aus Abfahrtsreserve, Tagesfahrbedarf und dem gewählten Ladeprofil einschließlich eines gegebenenfalls aktiven HEMS. Diese Schätzung wird je Fahrtag neu an der Abfahrtsreserve angesetzt und beeinflusst die Kostenrechnung nicht.

Die linke Achse zeigt den Ladestand in Prozent. Auf der rechten Achse stehen die stündlichen mittleren Leistungen in kW für PV nach Abregelung, Hausverbrauch einschließlich Wärmepumpe und Fahrzeugladung, Netzbezug und Einspeisung einschließlich V2G. Die gestrichelten Linien zeigen den Austausch mit dem Netz. Alle Kurven sind einzeln schaltbar. Die Leistungsskala orientiert sich am Tagesmaximum der eingeblendeten Leistungswerte.

Der Gesamtverbrauch im Tagesdiagramm lässt sich in Haushalt, Wärmepumpe und Wallbox aufteilen. Jede Kurve ist einzeln schaltbar. Bei aktivem HEMS gelten die verschobenen Lasten. Für die Wallbox zählt nur der Strom zum Auto. V2H und V2G werden nicht als negativer Verbrauch verrechnet.

Die dritte Achse zeigt den dynamischen Arbeitspreis und das variable Netzentgelt in ct/kWh als getrennt schaltbare Stundenstufen. Der dynamische Preis enthält den Börsenpreis inklusive Mehrwertsteuer und die eingetragenen Aufschläge. Bei angerechnetem Modul 3 ersetzt das stündliche Netzentgelt den Standardanteil. Die beiden Kurven werden deshalb nicht addiert. Ohne aktivierten Tarif zeigt das Diagramm die jeweilige Vorschau. Fehlen gültige Zeitfenster, entfällt die Netzentgeltkurve. Negative Preise sind möglich.

## Wetterszenarien, Viertelstunden und Langfristrechnung

Neue Projekte und Angebote nutzen eine Viertelstundenbilanz. Gespeicherte Projekte ohne Zeitschritt bleiben zunächst bei 60 Minuten. Unter Wirtschaft lassen sich Wetterjahr, Zeitschritt, Abzinsung und zusätzliche Ersatzkosten ändern. Speicherersatz und Kapazitätsverlust stehen im Speicherabschnitt. Der Kapitalwert ist ein Zusatzszenario, die bisherige Grundrechnung bleibt separat.

Für die historischen Monatsprofile aus DWD CDC ST/TU aus dem Projektordner `python3 scripts/weather-history.py /tmp/enersim-dwd-history` ausführen. Die Rohdaten bleiben außerhalb des Projekts. Wetterjahre sind monatliche Anpassungen am Verlauf 2025, keine historischen Stunden-Replays. Die 3D-Wetteranimation und die Preise bleiben auf 2025. Der Soll-Ist-Vergleich verwendet modellierte Profile ohne Übernahme gemessener Zeitreihen und berücksichtigt nur die importierten Intervalle 2025.

Kontrollfälle mit `node scripts/test-phase2.cjs`. Die Methodikseite dokumentiert die Quellen, die COP-Prüfpunkte und die Modellgrenzen.

## Dachbelegung, Systemprüfung und Beratung

Im Kapitel Gebäude die Fläche im Bild markieren. Die automatische Suche prüft Formate und Kantenwinkel, die manuelle Drehung bleibt verfügbar. Fläche übernehmen und im PV-Kapitel mit „Dach belegen“ die Leistung für alle Flächen setzen. Unter Standort → Budget und Optimierungsziel stehen Preisstresstest, Reserve, Mindestautarkie, Funktionsvorgabe und Feinsuche zur Verfügung.

Im Ergebnis zeigt „Systemprüfung und Beratung“ die simulierten HEMS-Funktionen und vergleicht manuell gewählte Schnittstellen. Diese technischen Hinweise ersetzen keine Herstellerfreigabe. Gesprächsziel, Prüfliste, Schnittstellen und Notizen gelten nur für das aktuelle Ergebnis. Vor dem Wechsel der Planung den Bericht sichern. Der HTML-Export enthält keine Rohmesswerte, Adressen aus dem Formular oder Projektkonten. Freitext wird nur nach Auswahl aufgenommen. Die Datei ist unverschlüsselt und gehört außerhalb des Repositorys abgelegt. Regressionstests mit `node scripts/test-consultation.cjs` und `node scripts/test-layout.cjs`.
