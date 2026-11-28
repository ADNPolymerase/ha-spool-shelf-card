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
- A click opens the spool in Spoolman when its URL is set, otherwise the Home Assistant more-info dialog.
- Visual editor for every option, English and French (follows your Home Assistant language), sections layout support.
- Reads only Home Assistant entities, never the Spoolman API, so it works when Home Assistant is opened over HTTPS.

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
| `sort` | `name` | Order within a location: `name`, `remaining` (least first) or `material`. |
| `show_archived` | `false` | Show archived spools. The integration must fetch them too (its own *show archived* option). |
| `spoolman_url` | | Spoolman address. A click then opens `<url>/spool/show/<id>`. |
| `entities` | every spool | List of `sensor.spoolman_spool_<id>` to show, in place of automatic discovery. |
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

## How the values are read

- Weight left: the state of the spool sensor, converted to grams whatever unit Home Assistant shows it in.
- Percentage: `sensor.spoolman_spool_<id>_used_percentage` when it exists, otherwise weight left divided by the initial weight (the spool's initial weight, or the filament's net weight).
- Name, material, vendor, colour and location: the attributes of the spool sensor, or the sibling entities (`_filament_name`, `_material`, `_vendor`, `_color_hex`, `_location`, `select…_location`) when the attribute is gone.

## License

MIT
