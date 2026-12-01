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
- Groupement par emplacement, matière, famille de couleur ou fabricant, tri par nom, poids restant, matière ou couleur, et filtre par matière avec un bouton par matière.
- Un appui ouvre un menu pour déplacer la bobine (au séchoir, vers un emplacement ou sans emplacement), corriger son poids ou l'archiver. Les modifications partent vers Spoolman par l'action `spoolman.patch_spool` de l'intégration.
- Une boîte imprimante pour un CANVAS Elegoo ou des AMS Bambu Lab (en ligne, ou en 2 x 2 comme le CANVAS) : les emplacements avec la bobine que Spoolman y place, le filament annoncé par l'imprimante, l'emplacement en cours (sa bobine tourne), une alerte quand ils diffèrent, et, pour un emplacement où Spoolman ne range aucune bobine, la bobine la plus proche, marquée aussi de l'emplacement dans la liste (un appui sur la marque l'y associe).
- Un séchoir dessiné en boîte en haut de la carte : ses bobines, ses places libres (un appui permet de choisir la bobine à sécher), température et humidité de vos capteurs, et la durée de séchage de chaque bobine.
- Éditeur visuel pour toutes les options, anglais et français (suit la langue de Home Assistant), compatible avec la disposition en sections.
- Ne lit que des entités Home Assistant, jamais l'API Spoolman : fonctionne quand Home Assistant est ouvert en HTTPS.

![Vue 3/4](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/three-quarter.fr.png)

![Menu d'une bobine](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/menu.fr.png)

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
| `group_by` | `location` | Sections par `location` (emplacement), `material` (matière), `color` (famille de couleur) ou `vendor` (fabricant). Les emplacements estompés restent à part, en dernier. |
| `sort` | `name` | Ordre dans une section : `name` (nom), `remaining` (restant, le plus bas d'abord), `material` (matière) ou `color` (couleur). |
| `show_filters` | `false` | Un bouton par matière au-dessus des bobines. |
| `tap_action` | `menu` | Effet d'un appui : `menu` (déplacer, poids, archiver), `spoolman` (ouvre `spoolman_url`) ou `more-info` (fiche Home Assistant). |
| `printer` | | L'imprimante et son CANVAS ou ses AMS, voir plus bas. |
| `dryer` | | Le séchoir, voir plus bas. |
| `show_archived` | `false` | Afficher les bobines archivées. L'intégration doit aussi les récupérer (son option *afficher les archivées*). |
| `spoolman_url` | | Adresse de Spoolman, pour le bouton *Ouvrir dans Spoolman* (`<url>/spool/show/<id>`). |
| `entities` | toutes | Liste de `sensor.spoolman_spool_<id>` à afficher, à la place de la découverte automatique. |
| `spool_view` | `front` | Dessin des bobines : `front` (de face) ou `three_quarter` (vue 3/4). |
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

### Imprimante (CANVAS Elegoo, AMS Bambu Lab)

Chaque emplacement est un emplacement Spoolman : `CANVAS A1` à `CANVAS A4` pour un CANVAS Elegoo, `AMS A1` à `AMS D4` pour des AMS Bambu Lab (A pour le premier AMS, B pour le deuxième...), `AMS Ext` pour une bobine externe. Un appui sur un emplacement liste les bobines de la plus proche à la plus éloignée de ce qu'annonce l'imprimante (même matière d'abord, puis couleur voisine) et y range celle choisie. Le menu d'une bobine déjà dans une case propose aussi d'y mettre une autre bobine.

- **CANVAS Elegoo** ([intégration Elegoo](https://github.com/danielcherubini/elegoo-homeassistant)) : `prefix` suffit. La carte lit `sensor.<prefix>_a1_color` à `_a4_color`, `_a1_name`, `_a1_attributes`, `_active_tray_id` et `binary_sensor.<prefix>_canvas_connected`. Quand le CANVAS est débranché, ses emplacements sont estompés.
- **AMS Bambu Lab** ([ha-bambulab](https://github.com/greghesp/ha-bambulab)) : `prefix` pour un AMS (`sensor.<prefix>_tray_1` à `_tray_4`), ou `slots` pour plusieurs AMS et la bobine externe. Couleur, type, nom, vide, actif et restant viennent des attributs de chaque emplacement.

| Option | Description |
|---|---|
| `prefix` | Préfixe des entités des emplacements. L'éditeur liste les CANVAS et AMS qu'il trouve. |
| `slots` | Les entités des emplacements dans l'ordre, AMS après AMS, à la place de `prefix`. |
| `name` | Nom affiché sur l'imprimante. |
| `layout` | `row` (par défaut, en ligne) ou `canvas` : 2 x 2 comme le CANVAS, A1 A4 au-dessus de A2 A3. |
| `location_prefix` | Préfixe d'emplacement Spoolman des emplacements. Par défaut `CANVAS` pour un CANVAS, `AMS` sinon. |
| `storage_location` | Où va la bobine déjà présente quand une autre prend sa place. Sans cette option, elle retourne là où elle était avant la case (`previous_field`), ou sans emplacement. |
| `previous_field` | Un champ extra Spoolman (*Settings → Extra fields → Spool*, type texte) dans lequel la carte note où était une bobine avant que vous la mettiez dans une case. Le menu de la bobine propose alors de l'y remettre, comme le blueprint ci-dessous en fin d'impression. |
| `active_entity`, `connected_entity` | Emplacement actif (un nombre, 0 pour le premier) et connexion de l'unité, quand les entités des emplacements ne le disent pas. |

![Choix de la bobine d'un emplacement](https://raw.githubusercontent.com/ADNPolymerase/ha-spool-shelf-card/main/docs/slot.fr.png)

```yaml
type: custom:ha-spool-shelf-card
printer:
  prefix: atelier_elegoo_centauri_carbon_2
  name: Centauri Carbon 2
  layout: canvas
  storage_location: Atelier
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
    - sensor.x1c_externalspool_external_spool
  storage_location: Atelier
```

### Déduire le filament utilisé après une impression

Un blueprint, dans ce dépôt, déduit en fin d'impression le filament de chaque case de la bobine que Spoolman y place, puis vous envoie un résumé. Avec un téléphone, il demande aussi s'il faut remettre les bobines là où elles étaient avant leur case.

[![Importer le blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FADNPolymerase%2Fha-spool-shelf-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fspoolman_deduct_filament.yaml)

| Imprimante | Grammes par case |
|---|---|
| AMS Bambu Lab ([ha-bambulab](https://github.com/greghesp/ha-bambulab)) | Exacts : attributs de `sensor.<imprimante>_print_weight` (`AMS 1 Tray 2`, `External Spool`...). |
| CANVAS Elegoo avec le proxy gcode | Exacts : `sensor.<imprimante>_a1_grams` à `_a4_grams`. |
| CANVAS Elegoo sans le proxy | Impressions d'une seule couleur seulement : le total de l'impression va à la case active. Une impression multicolore n'est pas déduite, l'intégration ne sait pas combien chaque case a utilisé. |

Une impression annulée est déduite au prorata de son avancement si vous indiquez un capteur d'avancement (`sensor.<imprimante>_print_progress` avec ha-bambulab), sinon pas du tout. La bobine d'une case est celle dont l'emplacement Spoolman est la case, comme dans la carte : `AMS A2`, `AMS Ext`, `AMS HT1`, `CANVAS A1`.

### Séchoir

Le séchoir est un emplacement Spoolman : mettre une bobine au séchoir la déplace vers cet emplacement.

| Option | Description |
|---|---|
| `location` | L'emplacement Spoolman utilisé pour le séchoir. Obligatoire. |
| `name` | Nom affiché sur le séchoir. Par défaut, l'emplacement. |
| `temperature_entity`, `humidity_entity` | Capteurs affichés sur l'écran du séchoir. Au-dessus de 30 °C, le séchoir est dessiné en chauffe. |
| `capacity` | Nombre de bobines qu'il contient, dessinées en places libres. |
| `since_field` | Un champ extra Spoolman (*Paramètres → Champs supplémentaires → Bobine*, type texte) où la carte écrit l'heure d'entrée au séchoir, pour afficher la durée de séchage. |

```yaml
type: custom:ha-spool-shelf-card
show_filters: true
dryer:
  location: Séchoir
  name: Sunlu S2
  temperature_entity: sensor.sechoir_temperature
  humidity_entity: sensor.sechoir_humidite
  capacity: 2
  since_field: dried_at
```

## Lecture des valeurs

- Poids restant : l'état du capteur de la bobine, converti en grammes quelle que soit l'unité affichée par Home Assistant.
- Pourcentage : `sensor.spoolman_spool_<id>_used_percentage` s'il existe, sinon le poids restant divisé par le poids initial (celui de la bobine, ou le poids net du filament).
- Nom, matière, fabricant, couleur et emplacement : les attributs du capteur de la bobine, ou les entités sœurs (`_filament_name`, `_material`, `_vendor`, `_color_hex`, `_location`, `select…_location`) quand l'attribut a disparu.

## Licence

MIT
