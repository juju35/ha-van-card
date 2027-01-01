# Changelog

## 1.0.3 - 2027-01-01

### Fixes
- **`animations: false`** stops everything that moves in the card: its transitions too, and what still moved outside the illustrated header. Its states and its buttons stay.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.0.2 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.
- When a value changes, the card is updated in place instead of being written again: hover, focus, scroll and animations are kept.

## 1.0.1 - 2026-12-26

### Fixes
- The dashboard no longer jumps back up when the card is drawn again.

## 1.0.0 - 2026-12-22

### Features
- **Van Card** (`custom:van-card`): a camper van or a sailing boat, **cut open**: the fresh and grey water, the gas, the battery, the sun and the temperature where they are on board.
- **You can stay until…**: the day the first of them gives up, and the **days left** for each, from what the last week really used.
- **Buttons** for what is on board, and the **list before leaving**, foldable, with the level of the van.
- **Boats**: the anchor holding or dragging, the bilge, the depth, the wind and the fuel.
- **Illustrated header**: the van by the sea; the boat at anchor, under sail or in a chop; night with a dark theme.
- **Auto-discovery** by name, device or area; every role settable by hand.
- **Van Mini Card** (`custom:van-mini-card`): the tanks and the battery, or the sea when a boat is under way, with a zoom to the full card.
- Visual editor for both cards, light and dark themes, 22 languages.
