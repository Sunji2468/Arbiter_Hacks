# ReLoop

Scan it. Separate it. Give it another life. An Expo (React Native) app that breaks products into parts, applies verified local recycling rules, and plans drop-off trips.

## Run

    npm install
    cp .env.example .env     # optional; every paid service is off without a key
    npx expo start           # press i for the iOS simulator, or scan the QR code with Expo Go
    npm test                 # unit tests (planner, rules, Open Food Facts client)

Requires Node 22.13 or newer.

## Status

Working (tested on the iOS 26.5 simulator):
- Home, scanner (manual entry and photo library), material breakdown with exploded parts view, sorting guide, basket
- Verified rules and facilities for Mecklenburg County, NC (Charlotte). Other locations show a "not covered" notice. Demo mode uses fictional data and is labelled as such.
- Brand and barcode search through Open Food Facts with evidence labels (manufacturer, database-reported, estimate, unknown)
- Route planner (facility selection plus visiting order), along-my-journey suggestions, facility reports (unverified), product library, compost plan and tracker

Not yet verified:
- Live camera barcode scanning and camera capture (the simulator has no camera; needs a physical iPhone)
- Road distances: routes are labelled "Estimated" until `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is set
- Photo recognition: needs your own backend at `EXPO_PUBLIC_API_BASE_URL` (`POST /identify`)
- Compost notifications run in Expo Go with limitations; a development build is recommended

## Data sources

| Data | Source | Licence / terms |
|---|---|---|
| Curbside rules, facilities, hours, holidays | [Mecklenburg County Solid Waste](https://wipeoutwaste.mecknc.gov/) pages, checked 2026-12-14 | Public government information |
| Facility coordinates | Geocoded from official addresses with OpenStreetMap Nominatim | ODbL |
| Brand products, packaging, product photos | [Open Food Facts](https://world.openfoodfacts.org/) | Data ODbL, photos CC BY-SA |
| Common-item photos | Wikimedia Commons (see `assets/products/credits.json`) | Per-file CC licences / public domain |
| Composting guidance | [US EPA: Composting at Home](https://www.epa.gov/recycle/composting-home) | Public domain |

Recycling answers come only from the verified rules engine (`src/engine/rules.ts`). Product databases and AI estimates identify materials; they never decide whether something is accepted.

## API keys

Put keys in `.env` (git-ignored). `EXPO_PUBLIC_*` values are bundled into the app, so restrict them by bundle ID in the provider's console.

## Tests

- Unit: `npm test`
- Simulator end-to-end: [Maestro](https://maestro.mobile.dev) flows in `.maestro/`. Start `npx expo start`, open the app in Expo Go on a booted simulator, then `maestro test .maestro/`.
