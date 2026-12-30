# Pufferspeicher-Karte für Home Assistant

Zeigt zwei Pufferspeicher mit je drei Temperaturfühlern: den Ladestand in Prozent wie bei einem Akku, die Schichtung als Farbverlauf von Blau nach Rot und den Verlauf mit getrennten Farben für Laden und Entladen.

*English: Home Assistant cards for two buffer tanks with three temperature sensors each: state of charge, stratification and charge/discharge history. Labels are in German.*

![Übersichtsseite mit Speicherkarte, Verlauf und Prognose](bilder/seite-heizung.png)

*Alle Bilder zeigen erfundene Beispielwerte.*

## Was ist dabei?

| Datei | Inhalt | Nötig? |
|---|---|---|
| `pufferspeicher-card.js` | beide Karten: Speicher und Verlauf | ja |
| `beispiele/puffer_auswertung.yaml` | Ladestand als Sensor, kWh-Zähler, Erkennung von Laden und Entladen, Prognose, Kalendereinträge | für Verlauf und Auswertung |
| `beispiele/dashboard-heizung.yaml` | fertige Übersichtsseite | nein |
| `beispiele/dashboard-auswertung.yaml` | Auswertung nach Tagen und Monaten | nein |

**Voraussetzung:** zwei gleich große Speicher mit je drei Temperaturfühlern (oben, Mitte, unten), die in Home Assistant schon als Sensoren vorhanden sind. Der Kessel selbst muss nicht eingebunden sein.

## 1. Karte installieren

**Über den Marketplace** (ab Home Assistant 2026.11, früher HACS)
1. **Einstellungen → Marketplace → Über Link hinzufügen** (oben rechts)
2. Adresse dieses GitHub-Projekts einfügen und hinzufügen. Wird nach dem Typ gefragt, **Dashboard** wählen. Home Assistant verlangt dafür eine Verbindung zu GitHub.
3. „Pufferspeicher-Karte“ installieren und den Browser neu laden. Die Ressource wird automatisch eingetragen.

In älteren Versionen geht es über HACS: **⋮ → Benutzerdefinierte Repositories**, Typ **Dashboard**.

**Von Hand**
1. `pufferspeicher-card.js` in den Ordner `www` neben der `configuration.yaml` kopieren. Musstest du den Ordner neu anlegen, Home Assistant neu starten.
2. **Einstellungen → Dashboards → ⋮ → Ressourcen → Ressource hinzufügen**
3. URL `/local/pufferspeicher-card.js?v=1`, Typ **JavaScript-Modul**

Fehlt der Menüpunkt „Ressourcen“, im eigenen Benutzerprofil den **erweiterten Modus** einschalten. Nach jedem Update die Zahl hinter `?v=` erhöhen, sonst zeigt der Browser die alte Fassung.

## 2. Speicherkarte einfügen

<img src="bilder/speicher.png" width="350" alt="Speicherkarte mit Ladestand und Temperaturen">

Dashboard bearbeiten → **Karte hinzufügen** → „Pufferspeicher“ suchen und die Fühler auswählen. Oder als YAML:

```yaml
type: custom:pufferspeicher-card
tank1_top: sensor.puffer_1_oben
tank1_mid: sensor.puffer_1_mitte
tank1_bottom: sensor.puffer_1_unten
tank2_top: sensor.puffer_2_oben
tank2_mid: sensor.puffer_2_mitte
tank2_bottom: sensor.puffer_2_unten
```

| Option | Standard | Bedeutung |
|---|---|---|
| `title` | Pufferspeicher | Überschrift |
| `tank1_name`, `tank2_name` | Puffer 1, Puffer 2 | Namen der Speicher |
| `volume` | 1000 | Liter **je Speicher** |
| `t_min` | 35 | Temperatur für 0 % |
| `t_max` | 85 | Temperatur für 100 % |
| `swap` | true | Speicher 1 rechts anzeigen |
| `dark` | true | immer dunkel; `false` = Farben des Themes |

## 3. Auswertung einrichten (optional)

1. In der `configuration.yaml` ergänzen. Gibt es dort schon einen Abschnitt `homeassistant:`, nur die zweite Zeile darunter einfügen:
   ```yaml
   homeassistant:
     packages: !include_dir_named packages
   ```
2. Neben der `configuration.yaml` den Ordner `packages` anlegen und `beispiele/puffer_auswertung.yaml` hineinkopieren.
3. In der Datei alle mit **ANPASSEN** markierten Stellen ändern: Fühler, Außenfühler, Gesamtvolumen und bei Bedarf die Temperaturgrenzen. Der unterste Fühler am Rücklauf (Puffer 2 unten) wird ganz oben in der Datei eingetragen, weil er geglättet wird.
4. **Entwicklerwerkzeuge/Werkzeuge → YAML → Konfiguration prüfen**, dann neu starten.
5. Für die Kalendereinträge die Integration **Lokaler Kalender** mit dem Namen `Heizprotokoll` anlegen. Ohne Kalender läuft alles andere trotzdem.

Danach gibt es unter anderem diese Entitäten:

| Entität | Bedeutung |
|---|---|
| `sensor.puffer_ladestand` | Ladestand in % |
| `sensor.puffer_phase` | Laden oder Entladen |
| `sensor.puffer_geladen`, `sensor.puffer_entnommen` | Zähler in kWh |
| `sensor.puffer_letzte_ladung`, `sensor.puffer_letzte_ladedauer` | letzte Ladung in kWh und Stunden |
| `sensor.puffer_letzte_entladung`, `sensor.puffer_letzte_entladedauer` | letzte Entladung in kWh und Stunden |
| `sensor.puffer_nachladen` | voraussichtlicher Zeitpunkt zum Nachladen |
| `input_number.puffer_reserve` | Ladestand, ab dem nachgeladen werden soll |
| `sensor.puffer_verbrauch_je_gradtag` | Verbrauch bezogen auf die Außentemperatur |

### Kalender

Jede abgeschlossene Ladung und Entladung wird als Termin eingetragen, mit kWh, Dauer, Ladestand und Außentemperatur:

![Kalender mit Ladungen und Entladungen](bilder/kalender.png)

<img src="bilder/kalender-eintrag.png" width="450" alt="Einzelner Kalendereintrag einer Ladung">

## 4. Verlaufskarte einfügen

<img src="bilder/verlauf.png" width="350" alt="Ladestand mit Laden in Gelb und Entladen in Blau">

Braucht `sensor.puffer_ladestand` aus Schritt 3 oder einen eigenen Sensor in Prozent.

```yaml
type: custom:puffer-verlauf-card
title: Ladestand, 24 Stunden
entity: sensor.puffer_ladestand
```

| Option | Standard | Bedeutung |
|---|---|---|
| `hours` | 24 | Zeitraum in Stunden |
| `threshold` | 7 | Prozentpunkte in Gegenrichtung, ab denen ein Wechsel gilt |
| `color_charge` | `#f5b82e` | Farbe beim Laden |
| `color_discharge` | `#4c8dff` | Farbe beim Entladen |
| `dark` | true | immer dunkel |

## 5. Fertige Seiten verwenden (optional)

Neues Dashboard anlegen, **Stift → ⋮ → Raw-Konfigurationseditor** öffnen, alles durch den Inhalt einer der beiden `dashboard-…`-Dateien ersetzen und die Fühlernamen anpassen.

`dashboard-heizung.yaml` ist die Übersicht ganz oben. `dashboard-auswertung.yaml` hat zwei Ansichten:

**Täglich**

![Auswertung nach Tagen](bilder/seite-auswertung-tage.png)

**Monatlich**

![Auswertung nach Monaten](bilder/seite-auswertung-monate.png)

## So wird gerechnet

- **Ladestand:** Jeder Fühler zählt zwischen `t_min` (0 %) und `t_max` (100 %), angezeigt wird der Mittelwert aller sechs.
- **Wärmemenge:** mittlere Temperatur × Liter × 0,001163 kWh.
- **Laden und Entladen** werden an den Wendepunkten der Wärmemenge erkannt: Ändert sie sich um 8 kWh in die Gegenrichtung, beginnt eine neue Phase, rückwirkend ab dem Wendepunkt.
- **Fühler am Rücklauf:** Puffer 2 unten springt oft, weil dort Rücklaufwasser einströmt. Er wird über 60 Minuten geglättet und zählt bei der Erkennung von Laden und Entladen nicht mit. Der Ladestand der Karte zeigt die direkten Messwerte und kann deshalb leicht vom Sensor abweichen.
- **Prognose:** Tempo der laufenden Entladung, am Anfang das der letzten, wenn diese mindestens 3 Stunden gedauert hat.

## Grenzen

- Die kWh-Werte sind Näherungen aus drei Fühlern je Speicher und ersetzen keinen Wärmemengenzähler.
- Wärme, die während des Ladens gleichzeitig verbraucht wird, ist nicht sichtbar. Erfasst wird nur, was sich im Speicher ändert.
- Die Prognose geht von gleichbleibendem Verbrauch aus und kennt keine Wettervorhersage.
- Nur zur Anzeige gedacht, nicht zur Steuerung oder als Sicherheitseinrichtung.

## Häufige Probleme

| Anzeige | Lösung |
|---|---|
| „Custom element doesn't exist“ | Ressource prüfen, Browser neu laden (Safari: Cmd + Option + R) |
| „Kein Messwert: …“ | Der Name des Fühlers stimmt nicht oder er ist offline |
| „Entität nicht gefunden“ | Paket fehlt oder Home Assistant wurde nicht neu gestartet |
| „Noch keine Daten“, „Unbekannt“ | Normal bis zur ersten vollständigen Ladung und Entladung |

## Lizenz

[MIT](LICENSE)
