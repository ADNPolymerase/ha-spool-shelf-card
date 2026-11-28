# Spool Shelf Card

<a href="https://github.com/ADNPolymerase/ha-spool-shelf-card/blob/main/README.md"><img src="https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/lang-en.svg" alt="Read in English" height="60"></a>

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/v/release/ADNPolymerase/ha-spool-shelf-card?sort=semver)](https://github.com/ADNPolymerase/ha-spool-shelf-card/releases)
[![HACS Action](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/hacs.yml)
[![Tests](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/test.yml/badge.svg)](https://github.com/ADNPolymerase/ha-spool-shelf-card/actions/workflows/test.yml)
[![HA Version](https://img.shields.io/badge/Home%20Assistant-2024.1%2B-blue.svg)](https://www.home-assistant.io)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-yellow.svg?logo=buy-me-a-coffee)](https://buymeacoffee.com/adnpolymerase)

<a href="https://buymeacoffee.com/adnpolymerase" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-orange.png" alt="Buy Me A Coffee" height="60"></a>
<a href="https://adnpolymerase.github.io/HA/" target="_blank"><img src="https://raw.githubusercontent.com/ADNPolymerase/HA/main/assets/site-button.svg" alt="Lien vers mon github.io pour mes autres projets" height="60"></a>

Vos bobines de filament [Spoolman](https://github.com/Donkie/Spoolman) dans une carte Lovelace : chaque bobine dessinée dans la couleur de son filament, plus fine à mesure qu'elle se vide, avec le poids restant, groupées par emplacement.

**[Essayer la démo](https://adnpolymerase.github.io/ha-spool-shelf-card/docs/demo.html)** : thème clair ou sombre, anglais ou français, sans Home Assistant.

[![Capture de Spool Shelf Card](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/screenshot.fr.png)](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/screenshot.fr.png)

## Fonctions

- Une section par emplacement, dans l'ordre choisi. Les emplacements listés dans `dimmed_locations` (les bobines en commande, par exemple) passent en dernier, estompés, avec une bordure pointillée et sans pourcentage.
- Chaque bobine : couleur du filament (multicolore en secteurs ou en bandes), nom, fabricant et matière, poids restant et pourcentage. Les couleurs très claires ou très sombres reçoivent un liseré pour rester visibles dans les deux thèmes.
- En-tête avec le nombre de bobines, le poids total et le nombre de bobines sous le seuil de stock bas. Sous ce seuil, le poids s'affiche en rouge.
- Un clic ouvre la bobine dans Spoolman quand son URL est renseignée, sinon la fiche Home Assistant.
- Éditeur visuel pour toutes les options, anglais et français (suit la langue de Home Assistant), compatible avec la disposition en sections.
- Ne lit que des entités Home Assistant, jamais l'API Spoolman : fonctionne quand Home Assistant est ouvert en HTTPS.

## Prérequis

L'[intégration Spoolman](https://github.com/Disane87/spoolman-homeassistant) de Disane87, installée depuis HACS et reliée à votre serveur Spoolman. La carte lit ses entités `sensor.spoolman_spool_<id>`, et leurs entités sœurs quand un attribut manque.

## Installation (HACS)

1. Dans HACS, menu ⋮ → **Dépôts personnalisés**, ajouter `https://github.com/ADNPolymerase/ha-spool-shelf-card` en type **Tableau de bord**.
2. Chercher **Spool Shelf Card**, l'installer, puis recharger le navigateur sans cache (Ctrl+Maj+R / Cmd+Maj+R).
3. Ajouter une carte **Spool Shelf Card** à un tableau de bord. Sans option, elle montre toutes les bobines.

<details>
<summary>Installation manuelle</summary>

Copier `dist/ha-spool-shelf-card.js` dans `config/www/`, puis ajouter `/local/ha-spool-shelf-card.js` comme **module JavaScript** dans *Paramètres → Tableaux de bord → Ressources*.
</details>

## Configuration

| Option | Défaut | Description |
|---|---|---|
| `title` | `Filaments` | Titre de la carte. `""` le masque. |
| `low_threshold` | `200` | Poids en grammes sous lequel une bobine est en stock bas. |
| `dimmed_locations` | `["En commande"]` | Emplacements affichés en dernier, estompés. `[]` pour aucun. |
| `location_order` | | Emplacements affichés en premier, dans cet ordre. Les autres suivent par ordre alphabétique. |
| `sort` | `name` | Ordre dans un emplacement : `name` (nom), `remaining` (restant, le plus bas d'abord) ou `material` (matière). |
| `show_archived` | `false` | Afficher les bobines archivées. L'intégration doit aussi les récupérer (son option *afficher les archivées*). |
| `spoolman_url` | | Adresse de Spoolman. Un clic ouvre alors `<url>/spool/show/<id>`. |
| `entities` | toutes | Liste de `sensor.spoolman_spool_<id>` à afficher, à la place de la découverte automatique. |
| `compact` | `false` | Tuiles plus petites. |

### Exemples

```yaml
type: custom:ha-spool-shelf-card
```

```yaml
type: custom:ha-spool-shelf-card
title: Filaments
low_threshold: 150
location_order:
  - Boîte sèche
  - Atelier
dimmed_locations:
  - En commande
sort: remaining
spoolman_url: http://192.168.1.10:7912
```

```yaml
type: custom:ha-spool-shelf-card
title: Chargées
compact: true
entities:
  - sensor.spoolman_spool_3
  - sensor.spoolman_spool_7
```

## Lecture des valeurs

- Poids restant : l'état du capteur de la bobine, converti en grammes quelle que soit l'unité affichée par Home Assistant.
- Pourcentage : `sensor.spoolman_spool_<id>_used_percentage` s'il existe, sinon le poids restant divisé par le poids initial (celui de la bobine, ou le poids net du filament).
- Nom, matière, fabricant, couleur et emplacement : les attributs du capteur de la bobine, ou les entités sœurs (`_filament_name`, `_material`, `_vendor`, `_color_hex`, `_location`, `select…_location`) quand l'attribut a disparu.

## Licence

MIT
