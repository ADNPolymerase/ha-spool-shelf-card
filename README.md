# Spool Shelf Card

<a href="https://github.com/ADNPolymerase/ha-spool-shelf-card/blob/main/README.fr.md"><img src="https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/lang-fr.svg" alt="Lire en français" height="60"></a>

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/v/release/ADNPolymerase/ha-spool-shelf-card?sort=semver)](https://github.com/ADNPolymerase/ha-spool-shelf-card/releases)
[![HACS Action](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/hacs.yml)
[![Tests](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/test.yml/badge.svg)](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/test.yml)
[![HA Version](https://img.shields.io/badge/Home%20Assistant-2024.1%2B-blue.svg)](https://www.home-assistant.io)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-yellow.svg?logo=buy-me-a-coffee)](https://buymeacoffee.com/adnpolymerase)

<a href="https://buymeacoffee.com/adnpolymerase" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-orange.png" alt="Buy Me A Coffee" height="60"></a>
<a href="https://adnpolymerase.github.io/HA/" target="_blank"><img src="https://raw.githubusercontent.com/ADNPolymerase/HA/main/assets/site-button.svg" alt="Link to my github.io for my other projects" height="60"></a>

Your [Spoolman](https://github.com/Donkie/Spoolman) filament spools in a Lovelace card: each spool drawn in its filament colour, thinner as it empties, with the weight left, grouped by location.

**[Try the demo](https://adnpolymerase.github.io/ha-spool-shelf-card/docs/demo.html)**: light or dark, English or French, no Home Assistant needed.

[![Spool Shelf Card screenshot](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/screenshot.png)](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/screenshot.png)

## Features

- One section per location, in the order you choose. Locations listed in `dimmed_locations` (spools on order, for example) come last, faded, with a dashed border and no percentage.
- Each spool: filament colour (multi-colour filaments in sectors or bands), name, vendor and material, weight left and percentage. Light and very dark colours get an outline so they stay visible in both themes.
- Header with the number of spools, the total weight and how many spools are below your low stock threshold. Spools below it show their weight in red.
- Group by location, material, colour family or vendor, sort by name, weight left, material or colour, and filter by material with one button per material.
- A tap opens a menu to move the spool (to the dryer, any location or no location), correct its weight or archive it. Changes go to Spoolman through the integration's `spoolman.patch_spool` action.
- A printer box for an Elegoo CANVAS or Bambu Lab AMS units (in a row, or 2 x 2 like the CANVAS): the slots with the spool Spoolman has in each, the filament the printer reports, the slot printing (its spool turns), a warning when they differ, and, for a slot Spoolman has no spool in, the closest spool, also marked with the slot in the list (a tap on the mark assigns it).
- A dryer drawn as a box at the top: its spools, free slots (tap one to pick a spool to dry), temperature and humidity from your sensors, and how long each spool has been drying.
- Visual editor for every option, English and French (follows your Home Assistant language), sections layout support.
- Reads only Home Assistant entities, never the Spoolman API, so it works when Home Assistant is opened over HTTPS.

![Three-quarter view](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/three-quarter.png)

![Spool menu](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/menu.png)

## Requirements

The [Spoolman integration](https://github.com/Disane87/spoolman-homeassistant) by Disane87, installed from HACS and connected to your Spoolman server. The card reads its `sensor.spoolman_spool_<id>` entities, and their sibling entities when an attribute is missing.

## Installation (HACS)

1. In HACS, open the menu ⋮ → **Custom repositories**, add `https://github.com/ADNPolymerase/ha-spool-shelf-card` as a **Dashboard**.
2. Search for **Spool Shelf Card**, install it, then hard-refresh your browser (Ctrl+Shift+R / Cmd+Shift+R).
3. Add a **Spool Shelf Card** to a dashboard. With no option it shows every spool.

<details>
<summary>Manual installation</summary>

Copy `dist/ha-spool-shelf-card.js` to `config/www/`, then add `/local/ha-spool-shelf-card.js` as a **JavaScript module** under *Settings → Dashboards → Resources*.
</details>

## Configuration

| Option | Default | Description |
|---|---|---|
| `title` | `Filaments` | Card title. `""` hides it. |
| `low_threshold` | `200` | Grams below which a spool counts as low. |
| `dimmed_locations` | `["En commande"]` | Locations shown last, faded. `[]` for none. |
| `location_order` | | Locations shown first, in this order. The others follow alphabetically. |
| `group_by` | `location` | Sections by `location`, `material`, `color` (colour family) or `vendor`. Dimmed locations stay apart, last. |
| `sort` | `name` | Order within a section: `name`, `remaining` (least first), `material` or `color`. |
| `show_filters` | `false` | One button per material above the spools. |
| `tap_action` | `menu` | What a tap does: `menu` (move, weight, archive), `spoolman` (opens `spoolman_url`) or `more-info`. |
| `printer` | | The printer and its CANVAS or AMS, see below. |
| `dryer` | | The dryer, see below. |
| `show_archived` | `false` | Show archived spools. The integration must fetch them too (its own *show archived* option). |
| `spoolman_url` | | Spoolman address, for the *Open in Spoolman* button (`<url>/spool/show/<id>`). |
| `entities` | every spool | List of `sensor.spoolman_spool_<id>` to show, in place of automatic discovery. |
| `spool_view` | `front` | Spool drawing: `front` or `three_quarter`. |
| `compact` | `false` | Smaller tiles. |

### Examples

```yaml
type: custom:ha-spool-shelf-card
```

```yaml
type: custom:ha-spool-shelf-card
title: Filament
low_threshold: 150
location_order:
  - Dry box
  - Shelf
dimmed_locations:
  - On order
sort: remaining
spoolman_url: http://192.168.1.10:7912
```

```yaml
type: custom:ha-spool-shelf-card
title: Loaded
compact: true
entities:
  - sensor.spoolman_spool_3
  - sensor.spoolman_spool_7
```

### Printer (Elegoo CANVAS, Bambu Lab AMS)

Each slot is a Spoolman location: `CANVAS A1` to `CANVAS A4` for an Elegoo CANVAS, `AMS A1` to `AMS D4` for Bambu Lab AMS units (A for the first AMS, B for the second...), `AMS Ext` for an external spool. A tap on a slot shows the spools sorted by how close they are to what the printer reports (same material first, then nearest colour) and puts the chosen one there. The menu of a spool in a slot also offers to put another spool there.

- **Elegoo CANVAS** ([Elegoo integration](https://github.com/danielcherubini/elegoo-homeassistant)): `prefix` is enough. The card reads `sensor.<prefix>_a1_color` to `_a4_color`, `_a1_name`, `_a1_attributes`, `_active_tray_id` and `binary_sensor.<prefix>_canvas_connected`. When the CANVAS is unplugged its slots are faded.
- **Bambu Lab AMS** ([ha-bambulab](https://github.com/greghesp/ha-bambulab)): `prefix` for one AMS (`sensor.<prefix>_tray_1` to `_tray_4`), or `slots` for several AMS and the external spool. Colour, type, name, empty, active and remain come from the tray attributes.

| Option | Description |
|---|---|
| `prefix` | Prefix of the slot entities. The editor lists the CANVAS and AMS it finds. |
| `slots` | The slot entities in order, AMS after AMS, in place of `prefix`. |
| `name` | Name shown on the printer. |
| `layout` | `row` (default) or `canvas`: 2 x 2 like the CANVAS, A1 A4 over A2 A3. |
| `location_prefix` | Spoolman location prefix of the slots. Default `CANVAS` for a CANVAS, `AMS` otherwise. |
| `storage_location` | Where the spool already in a slot goes when another one takes it. Without it, the spool goes back to where it was before the slot (`previous_field`), or to no location. |
| `previous_field` | A Spoolman extra field (*Settings → Extra fields → Spool*, type text) in which the card notes where a spool was before you put it in a slot. The spool's menu then offers to put it back there, and so does the blueprint below at the end of a print. |
| `active_entity`, `connected_entity` | Active slot (a number, 0 for the first) and unit connection, when the slot entities do not say it. |

![Choosing the spool of a slot](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/slot.png)

```yaml
type: custom:ha-spool-shelf-card
printer:
  prefix: atelier_elegoo_centauri_carbon_2
  name: Centauri Carbon 2
  layout: canvas
  storage_location: Shelf
```

```yaml
type: custom:ha-spool-shelf-card
printer:
  name: X1 Carbon
  slots:
    - sensor.x1c_ams_1_tray_1
    - sensor.x1c_ams_1_tray_2
    - sensor.x1c_ams_1_tray_3
    - sensor.x1c_ams_1_tray_4
    - sensor.x1c_ams_2_tray_1
    - sensor.x1c_ams_2_tray_2
    - sensor.x1c_ams_2_tray_3
    - sensor.x1c_ams_2_tray_4
    - sensor.x1c_externalspool_external_spool
  storage_location: Shelf
```

### Deduct the filament used after a print

A blueprint, in this repository, deducts the filament each slot used from the spool Spoolman has in that slot, at the end of a print, then sends you a summary. With a phone, it also asks whether to put the spools back where they were before their slot.

[![Import the blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FADNPolymerase%2Fha-spool-shelf-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fspoolman_deduct_filament.yaml)

| Printer | Grams per slot |
|---|---|
| Bambu Lab AMS ([ha-bambulab](https://github.com/greghesp/ha-bambulab)) | Exact: attributes of `sensor.<printer>_print_weight` (`AMS 1 Tray 2`, `External Spool`...). |
| Elegoo CANVAS with the gcode proxy | Exact: `sensor.<printer>_a1_grams` to `_a4_grams`. |
| Elegoo CANVAS without the proxy | Single-colour prints only: the print's total goes to the active slot. A multi-colour print is not deducted, the integration does not know how much each slot used. |

A cancelled print is deducted in proportion to its progress when you give a progress sensor (`sensor.<printer>_print_progress` with ha-bambulab), otherwise not at all. The spool of a slot is the one whose Spoolman location is the slot, as in the card: `AMS A2`, `AMS Ext`, `AMS HT1`, `CANVAS A1`.

### Dryer

The dryer is a Spoolman location: putting a spool in it moves the spool there.

| Option | Description |
|---|---|
| `location` | The Spoolman location used for the dryer. Required. |
| `name` | Name shown on the dryer. Defaults to the location. |
| `temperature_entity`, `humidity_entity` | Sensors shown on the dryer's screen. Above 30 °C the dryer is drawn as heating. |
| `capacity` | Spools it holds, drawn as free slots. |
| `since_field` | A Spoolman extra field (*Settings → Extra fields → Spool*, type text) in which the card writes when a spool enters the dryer, to show how long it has been drying. |

```yaml
type: custom:ha-spool-shelf-card
show_filters: true
dryer:
  location: Dryer
  name: Sunlu S2
  temperature_entity: sensor.dryer_temperature
  humidity_entity: sensor.dryer_humidity
  capacity: 2
  since_field: dried_at
```

## How the values are read

- Weight left: the state of the spool sensor, converted to grams whatever unit Home Assistant shows it in.
- Percentage: `sensor.spoolman_spool_<id>_used_percentage` when it exists, otherwise weight left divided by the initial weight (the spool's initial weight, or the filament's net weight).
- Name, material, vendor, colour and location: the attributes of the spool sensor, or the sibling entities (`_filament_name`, `_material`, `_vendor`, `_color_hex`, `_location`, `select…_location`) when the attribute is gone.

## License

MIT
