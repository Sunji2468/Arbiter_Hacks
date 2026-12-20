# ReLoop

Scan it. Separate it. Give it another life. An Expo (React Native) app that breaks products into parts, applies verified local recycling rules, and plans drop-off trips.

## Run

For setup without terminal commands, [copy the coding agent prompt](../README.md#run-reloop-with-a-coding-agent).

    npm install
    cp .env.example .env     # optional for local overrides and API keys
    npx expo start           # press i for the iOS simulator, or scan the QR code with Expo Go
    npm test                 # unit tests (planner, rules, Open Food Facts client)

Use Node 22.x (22.13+) or 24.x (24.3+).

## Status

Working (tested on the iOS 26.5 simulator):
- Home, scanner (manual entry and photo library), material breakdown with exploded parts view, sorting guide, basket
- Verified rules and facilities for Mecklenburg County, NC (Charlotte). Other locations show a "not covered" notice. Demo mode uses fictional data and is labelled as such.
- Brand and barcode search through Open Food Facts with evidence labels (manufacturer, database-reported, estimate, unknown)
- Route planner (facility selection plus visiting order), along-my-journey suggestions, facility reports (unverified), product library, compost plan and tracker

Not yet verified:
- Live camera barcode scanning and camera capture (the simulator has no camera; needs a physical iPhone)
- Road distances: routes are labelled "Estimated" until `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is set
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

## Backend and API keys

Photo recognition sends images to the deployed ReLoop AWS API by default. No local backend or `.env` file is needed. To use a development server, set `EXPO_PUBLIC_API_BASE_URL` in `.env` to its device-accessible URL and restart Expo. A blank value uses AWS.

Put keys in `.env` (git-ignored). `EXPO_PUBLIC_*` values are bundled into the app, so restrict them by bundle ID in the provider's console.

## Tests

- Unit: `npm test`
- Simulator end-to-end: [Maestro](https://maestro.mobile.dev) flows in `.maestro/`. Start `npx expo start`, open the app in Expo Go on a booted simulator, then `maestro test .maestro/`.
