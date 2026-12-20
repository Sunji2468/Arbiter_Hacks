# ReLoop

**Scan it. Separate it. Give it another life.**

ReLoop is a mobile app (Expo / React Native) that helps people work out what to do with everyday items. It identifies a product, breaks it into parts with a 3D model, tells you where each part goes under your local recycling rules, and plans an efficient trip to the right drop-off points.

## What it does

- **Find a product** by barcode, brand or product name, plain-English search, a photo, or by picking a common item. Search covers food and drink, cosmetics, electronics, appliances, textiles and building materials.
- **See what it is made of.** Each product opens in an interactive 3D viewer (drag to rotate, pinch to zoom) with a Product / Exploded switch, numbered part markers, and a bottom sheet listing every part with its material, how reliable that information is, and what to do with it.
- **Get local disposal rules.** Curbside, drop-off or trash, with the source link and the date the rule was checked.
- **Think about reuse first.** A short condition question (does it work, is it empty, is it still wearable) puts reuse, donation and repair ahead of recycling. Electronics parts carry safety notes, for example "do not remove the battery".
- **Plan a trip.** A basket collects what needs a special drop-off. The planner picks the fewest suitable facilities, orders the stops around opening hours and fees, and suggests stops along a trip you are already making.
- **Compost.** A short questionnaire recommends a method, with a scrap log, maintenance reminders, and odor and pest troubleshooting.
- **Community.** Local questions and tips, and unverified reports about facilities. Reports are always shown separately from official information.

## How answers are decided

Where an item goes is decided only by a **rules engine** working from verified local rules (`reloop/src/engine/rules.ts`). Product databases, photo recognition and brand names can identify a product and its materials, but they never decide whether something is accepted. Every part of a product is labelled with how its material is known:

| Label | Meaning |
|---|---|
| Manufacturer | Supplied by the brand through the Open Facts producer platform |
| Database-reported | Reported by Open Facts contributors, not checked by the brand |
| Confirmed | True for every product of this generic type |
| Estimate | Typical for this kind of product, not reported for this one |
| Unknown | No usable information |

If a material is only an estimate, or no verified rule exists for your area, the app asks you to check the label or your local program instead of guessing. 3D models are generic illustrations of typical parts, not manufacturer models, and the app says so.

## Run ReLoop with a coding agent

Install Expo Go on your phone and connect it to the same Wi-Fi as your computer. Paste this prompt into a coding agent that can run commands on your computer.

> Run ReLoop from https://github.com/Sunji2468/Arbiter_Hacks on my computer. Use the existing checkout or clone it if needed. Follow the root README's agent instructions, use the deployed AWS backend, and keep Expo running. Show me the QR code and Expo link for my phone. Handle setup and troubleshooting for me.

Scan the QR code with the iPhone Camera app, or with the scanner in Expo Go on Android. Keep the computer awake while testing. To try the sorting guide without uploading a photo, tap **Scan an item → Enter manually → Plastic drink bottle**.

### iPhone requirement: sign in to Expo on both sides

Current Expo Go on a **physical iPhone** only opens a development project when Expo Go and Expo CLI on the computer are signed in to the **same Expo account**. If either side is signed out, or the accounts differ, Expo Go shows an error such as *"You need to be signed in to Expo Go and Expo CLI"*. Signing out of Expo Go does not help. Android phones and the iOS Simulator are not affected.

1. In Expo Go, tap the account icon in the top-right corner and sign in.
2. On the computer, run `npx expo login` from `reloop/`. It opens a browser page where you sign in with the same account. The password is typed only into that page.
3. Press **Try Again** in Expo Go. The server picks up the login without a restart.

If you cannot sign in, use the iOS Simulator (below) or an Android phone.

### Agent instructions

1. Use the repository on the tester's computer. A remote workspace may be unreachable from their phone. Preserve existing work and use the [mobile app directory](reloop/) for all commands below.
2. Check Node and npm. Prefer Node 22.13 or later in the 22.x line, or 24.3 or later in the 24.x line. Use an installed version manager if needed. On a fresh checkout run `npm ci` using the mobile lockfile.
3. Use the AWS API configured in [src/config.ts](reloop/src/config.ts). No credentials, database setup, or local backend are needed. Leave existing environment files alone. If a local URL overrides the default, set `EXPO_PUBLIC_API_BASE_URL` to an empty string for the Expo process only.
4. Start `npx expo start --go --lan` in a persistent terminal. Wait for Metro to be ready. If Expo does not print a QR code (for example, when no interactive terminal is attached), build the link `exp://<LAN-IP>:8081` yourself and generate a QR code for it. Show both, and keep the process running after replying.
5. Browsers cannot open `exp://` links. They must be opened from Expo Go (scan the QR code, or use **Enter URL manually**).
6. If Expo Go reports a sign-in error on an iPhone, explain the requirement above. You may start `npx expo login` so the browser sign-in opens, but the user must complete it themselves. Never ask for or type their password, and never suggest deleting an account. If they cannot sign in, offer the iOS Simulator or an Android phone.
7. If the phone cannot connect, check Wi-Fi, local network permissions and firewall access. Ask before exposing the dev server through a tunnel. If approved, restart with `npx expo start --go --tunnel` and share the new QR code and link.

Photo recognition sends selected images to the deployed AWS service.

## Run it yourself

    cd reloop
    npm ci
    npx expo start --go --lan      # then scan the QR code in Expo Go

Use Node 22.13+ on the 22.x line, or 24.3+ on the 24.x line. No `.env` file is needed. To use a different backend, copy `reloop/.env.example` to `reloop/.env` and set `EXPO_PUBLIC_API_BASE_URL`. A blank value uses the deployed AWS API.

### iOS Simulator

Requires macOS with Xcode and an iOS simulator runtime. No Expo sign-in is needed.

    cd reloop
    npx expo start --go --ios

The simulator has no camera, so barcode scanning and photo capture cannot be tried there. You can set a simulated location with `xcrun simctl location booted set 35.2271,-80.8431` (Charlotte, NC) to see local results. Its software graphics can be slow to show 3D models, so judge 3D performance on a real device.

## Repository layout

| Path | What it holds |
|---|---|
| `reloop/` | The Expo app. See [reloop/README.md](reloop/README.md) |
| `reloop/src/engine/` | Rules engine, trip planner (facility selection and route order), condition logic, compost logic |
| `reloop/src/data/` | Product catalog, materials, regional rules and facilities |
| `reloop/src/services/` | Open Facts search client (debounced, cached, throttled, retried), product builders, AWS identify client |
| `reloop/src/three/`, `reloop/src/components/Product3D.tsx` | 3D models and the viewer |
| `reloop/.maestro/` | End-to-end flows for the simulator |
| `backend/` | Photo-recognition API. See [backend/README.md](backend/README.md) |
| `.github/workflows/database.yml` | Syncs the product catalog to Supabase on every push to `main` |

## Backend

A small Node.js (Express) service recognizes products from a photo and returns ranked candidate IDs that match the app's catalog. Photos are processed in memory and not stored. It runs on AWS Lambda behind a public HTTPS URL, backed by a Supabase PostgreSQL catalog.

| Method | Path | Result |
|---|---|---|
| GET | `/health` | Database readiness and catalog size |
| POST | `/identify` | Multipart `image` upload, returns candidate IDs and a confidence score |

Keep photo uploads under about 4 MiB. Setup, migrations and AWS deployment are in [backend/README.md](backend/README.md). Do not run migrations against the production database from a branch.

## Data sources

| Data | Source | Licence / terms |
|---|---|---|
| Curbside rules, facilities, hours, holidays | [Mecklenburg County Solid Waste](https://wipeoutwaste.mecknc.gov/) | Public government information |
| Facility coordinates | Geocoded from official addresses with OpenStreetMap Nominatim | ODbL |
| Food, beauty and household products, packaging, photos | [Open Food Facts](https://world.openfoodfacts.org/), [Open Beauty Facts](https://world.openbeautyfacts.org/), [Open Products Facts](https://world.openproductsfacts.org/) | Data ODbL, photos CC BY-SA |
| Common-item photos | Wikimedia Commons (credits in `reloop/assets/products/credits.json`) | Per-file CC licences or public domain |
| Composting guidance | [US EPA: Composting at Home](https://www.epa.gov/recycle/composting-home) | Public domain |

Verified local rules currently cover **Mecklenburg County, NC (Charlotte)** only. In other areas the app says it has no verified rules and does not guess. A clearly labelled demo mode uses fictional places so the trip planner can be tried anywhere.

## Tests

    cd reloop
    npm test             # unit tests: rules, planner, compost, Open Facts client
    npm run typecheck

End-to-end flows use [Maestro](https://maestro.mobile.dev) in `reloop/.maestro/`. Start Expo, open the app in Expo Go on a booted simulator, then run `maestro test reloop/.maestro/<flow>.yaml`. The flows were written against earlier versions of the screens, so some selectors may need updating after UI changes.

## Known limitations

- Camera barcode scanning, camera capture and location permission have not been verified on a physical device.
- Trip distances are straight-line estimates, labelled "Estimated", until a Google Maps key is set in `.env`. Road distances need the Routes API.
- Compost reminders run with limited notification support in Expo Go. A development build is recommended.
- Open Food Facts search can be rate-limited or slow. The app throttles and retries, and says when a database did not respond.
- Facility reports and community posts are stored on the device only. Nothing is uploaded.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "You need to be signed in to Expo Go and Expo CLI" | Sign in to the same Expo account in Expo Go and with `npx expo login`. See [iPhone requirement](#iphone-requirement-sign-in-to-expo-on-both-sides) |
| `exp://…` link will not open in Safari or Chrome | Normal. Open it from Expo Go, or scan the QR code |
| Phone cannot reach the dev server | Same Wi-Fi as the computer, no guest network or VPN, local-network permission allowed. As a last resort use `--tunnel` |
| Expo Go says the project is incompatible | Update Expo Go from the App Store. The app uses Expo SDK 58 |
| 3D model is slow or blank in the simulator | The simulator uses software graphics. Wait, or test on a real device |
| Photo search returns nothing useful | Check the AWS API with the `/health` endpoint, and keep photos under 4 MiB |

## Licence and attribution

Product data from Open Facts databases is © its contributors under the Open Database License. Product photos are CC BY-SA. Follow each source's terms if you reuse data or images.
