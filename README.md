# ha-van-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-van-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-van-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-van-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-van-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-van-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-van-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-van-card)](https://github.com/juju35/ha-van-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-van-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/icon.svg" alt="Van Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-van-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://www.home-assistant.io/integrations/victron_ble/"><img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/victron_ble.png" alt="Victron Energy" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.home-assistant.io/integrations/mopeka/"><img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/mopeka.png" alt="Mopeka" height="48"></a>&nbsp;&nbsp;
  <a href="https://esphome.io"><img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/esphome.png" alt="ESPHome" height="48"></a>
</p>

A camper van or a boat, **cut open**: the tanks, the gas, the battery and the sun where they are on board, **how many days you can stay**, and the list before leaving.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-van-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Van](#screenshots) | `custom:van-card` | The vehicle in section with its readings, the day you have to leave and what limits it, the days left per tank, your buttons, and the list before leaving. |
| [Van mini](#van-mini) | `custom:van-mini-card` | What matters now: the tanks and the battery, or the wind and the depth of a boat under way. |

| Camper van | Boat |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-camper.png" alt="Camper van" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat.png" alt="Boat" width="400"> |

## Features

- **The cutaway**: a van or a sailing boat drawn in section, the tanks filled to their level, each reading wired to its place; by day and by night
- **You can stay until…**: the day the first of the fresh water, the grey tank, the toilet, the gas or the battery gives up, and its name
- **Days left** for each of them, from what you really used over the last week, refills left out
- **Buttons** for the pump, the lights, the heating… (`controls`)
- **Before you drive** (or sail), foldable: your own list — the step, the shore power, the windows, the gas —, what is left to do first; and the **level** of the van when it is measured
- **Boats**: the anchor holding or **dragging** beyond a radius, the bilge, the depth and the wind
- **Alerts**: water low, grey tank full, gas low, battery low, water in the bilge, anchor dragging — the card and its header turn to it
- **Illustrated header**: the van by the sea; the boat at anchor, under sail, or rocking in a chop when the anchor drags; night with a dark theme
- **Auto-discovery**: entities or devices named like a van or a boat; or give the `device`s, the `area`, or every entity by hand
- **Mini card**: the tanks and the battery, or the sea when a boat is under way; its zoom button opens the full card in place
- **Tap** a tile or a figure to open its entity's details
- Visual editor for both cards, light and dark themes, 22 languages, no external dependency

## Supported integrations

Any sensor on board can be used. The card finds the ones of the `device`s or the `area` you give, and those named like a van or a boat (*camper*, *motorhome*, *van*, *boat*, *voilier*…):

| | Integration | What the cards show |
|:---:|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/victron_ble.png" alt="Victron BLE" width="16"> | [Victron BLE](https://www.home-assistant.io/integrations/victron_ble/) (built in) | The battery, its voltage, the solar power |
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/mopeka.png" alt="Mopeka" width="16"> | [Mopeka](https://www.home-assistant.io/integrations/mopeka/) (built in) | The gas bottles and the tanks; give the entity by hand when its name does not say *gas* or *water* |
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/images/esphome.png" alt="ESPHome" width="16"> | [ESPHome](https://www.home-assistant.io/integrations/esphome/), [MQTT](https://www.home-assistant.io/integrations/mqtt/) (built in) | Tanks, gas scales, temperatures, levels, bilge and anchor |
| | [Any other](https://www.home-assistant.io/integrations/) (by hand) | Every role takes an entity |

## Prerequisites

- Home Assistant 2024.8 or later
- At least one sensor on board: a tank, the gas, the battery…
- The [recorder](https://www.home-assistant.io/integrations/recorder/) keeping them: the days left read the last week

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-van-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-van-card` — Type: **Dashboard**
3. Open **Van Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you: `/local/community/ha-van-card/ha-van-card.js`.

### Manual

1. Download `ha-van-card.js` and the `ha-van-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-van-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/ha-van-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

The main options are in the visual editor; the others are YAML only:

```yaml
# Everything found by its name
type: custom:van-card

# The devices of the van, the size of its tanks, buttons and the list before leaving
type: custom:van-card
area: camper
fresh_size: 100
grey_size: 90
gas_size: 13
controls:
  - entity: switch.water_pump
    name: Pump
    icon: mdi:water-pump
  - light.awning
checks:
  - entity: binary_sensor.step
    name: Step
  - entity: cover.roof
    name: Roof
  - entity: sensor.gas_valve
    name: Gas valve
    ok: closed
tilt_side: sensor.van_roll
tilt_front: sensor.van_pitch

# A boat
type: custom:van-card
vehicle: boat
area: boat
anchor: sensor.anchor_distance
anchor_radius: 35

# The mini card
type: custom:van-mini-card
```

| Option | Type | Default | Description |
|---|---|---|---|
| `vehicle` | string | found | `van` or `boat`; a boat by its name, its anchor, its depth or its bilge |
| `device` | string or list |  | The devices on board |
| `area` | string |  | The area of the vehicle: everything in it is on board |
| `battery` | string | found | The leisure battery's level (%) |
| `voltage`, `power` | string | found | Its voltage, and the power that goes in (or out, negative) — **YAML only** |
| `solar` | string | found | The solar power |
| `fresh`, `grey`, `black` | string | found | The fresh water, the grey water and the toilet: a level in %, or a volume — `black`: **YAML only** |
| `gas` | string | found | The gas: a level in %, or a weight |
| `fuel` | string | found | The fuel (%), or a volume — **YAML only** |
| `fresh_size`, `grey_size`, `black_size`, `gas_size`, `fuel_size` | number |  | What each holds when full, in its sensor's unit; litres (kilos for the gas) for a level in % — `black_size`, `fuel_size`: **YAML only** |
| `inside`, `outside`, `fridge` | string | found | The temperatures — `outside`, `fridge`: **YAML only** |
| `place` | string | found | Where it is: a `device_tracker`, or a sensor with the place's name |
| `tilt_side`, `tilt_front` | string |  | The angles of the vehicle (°): positive when it leans right, and forward — **YAML only** |
| `anchor` | string | found | A boat: the distance from the anchor |
| `anchor_radius` | number | `40` | *Anchor dragging* beyond it, in the sensor's unit |
| `speed`, `wind`, `depth`, `bilge` | string | found | A boat's speed, wind, depth, and a binary sensor that is on with water in the bilge — **YAML only** |
| `low` | number | `15` | *Low* from this level down, *full* this close to the top of the grey tank and the toilet (%) |
| `controls` | list |  | The buttons: an entity, or an object with `entity`, `name` and `icon`; a tap toggles it |
| `checks` | list |  | The list before leaving: an entity, or an object (see below) |
| `title` | string | `Camper` or `Boat` | Card title |
| `show_title` | boolean | `true` | Show the title |
| `show_subtitle` | boolean | `true` | The line under the title |
| `navigation_path` | string | | A tap on the header opens this dashboard path |
| `illustration` | boolean | `true` | The illustrated header (`false`: the classic header) |
| `illustration_theme` | string | `auto` | `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `animations` | boolean | `true` | The header's animations. `false` stops everything that moves in this card, its transitions too |
| `zoom` | boolean | `true` | Mini card: the zoom button |
| `language` | string | Home Assistant's | Advanced: one of the [languages](#translations) |

Both cards take every option; the mini card uses the ones of its sections once zoomed in. Only `zoom` is its own.

`false` hides a reading found by itself (`outside: false`).

Each item of `checks` can be an object (YAML only):

| Key | Description |
|---|---|
| `entity` | What is checked (required) |
| `name`, `icon` | Its name and icon |
| `ok` | The state, or the list of states, that is right; by default what is closed, locked, off, stowed or home |

### A notification

The card only shows while it is open. For a message on the phone when the water runs low, an automation next to it, with your own entities:

```yaml
automation:
  - alias: Van water low
    triggers:
      - trigger: numeric_state
        entity_id: sensor.van_fresh_water
        below: 15
    actions:
      - action: notify.notify
        data:
          message: "Fresh water: {{ states('sensor.van_fresh_water') }} % left"
```

## Screenshots

| Before you drive | Water low | Anchor dragging |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-leaving.png" alt="Before you drive" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-low.png" alt="Water low" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-dragging.png" alt="Anchor dragging" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-leaving-dark.png" alt="Before you drive, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-low-dark.png" alt="Water low, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-dragging-dark.png" alt="Anchor dragging, dark" width="400"> |

| Narrow |
|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-narrow.png" alt="Narrow" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-narrow-dark.png" alt="Narrow, dark" width="300"> |

| Camper van, dark | Boat, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-camper-dark.png" alt="Camper van, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-dark.png" alt="Boat, dark" width="400"> |

### Animations

**At anchor** and **under sail**: the boat moves with the sea. **Dragging**: it rocks in the chop, its anchor line taut. All still with `animations: false`, or when the system asks for reduced motion.

| At anchor | Under sail | Dragging |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-anchor.gif" alt="At anchor" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-sailing.gif" alt="Under sail" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-dragging.gif" alt="Dragging" width="320"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-anchor-dark.gif" alt="At anchor, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-sailing-dark.gif" alt="Under sail, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-boat-dragging-dark.gif" alt="Dragging, dark" width="320"> |

### Van mini

| Camper van | Under way | Zoomed in |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-mini-camper.png" alt="Camper van" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-mini-sailing.png" alt="Under way" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-mini-zoom.png" alt="Zoomed in" width="320"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-mini-camper-dark.png" alt="Camper van, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-mini-sailing-dark.png" alt="Under way, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-van-card/main/screenshots/van-mini-zoom-dark.png" alt="Zoomed in, dark" width="320"> |

## How it works

- **Entities**: the role of each comes from its class, its unit and its name (*fresh*, *grey*, *gas*, *leisure*, *bilge*…). A starter battery is left out
- **Days left**: the falls of the last seven days added up (the rises, for a tank that fills), divided by the days recorded. Refills do not count, nor moves under 2 % — a tank that slops about. It needs half a day of history, and says *10 days or more* beyond
- **The battery** goes down at night and up with the sun: its days left come from its average level, today's against the one of two days before. *10 days or more* when the sun covers the use; nothing before two days of history
- **History**: `history/history_during_period`, fetched at first and every hour
- **Under way**: a boat over 1, a van over 5, in the speed sensor's unit
- **The cutaway** is a drawing, not your own vehicle: the readings are at their usual place
- **The anchor alert is not an anchor watch**: the card only shows while it is open. Set a real alarm for the night

## Development

```bash
npm install
npm run build        # stamps the version of package.json into dist/ha-van-card.js
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with mock data into screenshots/ (and the GIFs, needs ffmpeg)
```

The source is split into ES modules under `src/shared/` (entry `src/shared/index.js`) and the card in `src/van-card.js`; `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from. The screenshots are rendered by the **Screenshots** workflow on each pull request and committed to its branch by the screenshots bot.

### Releasing

1. Bump `version` in `package.json` and run `npm install` so that `package-lock.json` follows
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-van-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog sections as notes, and attaches `ha-van-card.js` and its translation files

## Translations

The card's texts follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-van-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
