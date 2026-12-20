# ReLoop

ReLoop is an Expo / React Native app that helps you sort items for recycling and plan drop-off trips.

## Run ReLoop with a coding agent

Install Expo Go on your phone and connect it to the same Wi-Fi as your computer. Paste this prompt into a coding agent that can run commands on your computer.

> Run ReLoop from https://github.com/Sunji2468/Arbiter_Hacks on my computer. Use the existing checkout or clone it if needed. Follow the root README’s agent instructions, use the deployed AWS backend, and keep Expo running. Show me the QR code and Expo link for my phone. Handle setup and troubleshooting for me.

Scan the QR code with the iPhone Camera app or the scanner in Expo Go on Android. Keep the computer awake while testing. To try the sorting guide without uploading a photo, tap **Scan an item → Enter manually → Plastic drink bottle**.

## Agent instructions

1. Use the repository on the tester’s computer. A remote workspace may be unreachable from their phone. Preserve existing work and use the [mobile app directory](reloop/) for all commands below.
2. Check Node and npm. Prefer Node 22.13 or later in the 22.x line, or 24.3 or later in the 24.x line. Use an installed version manager if needed. On a fresh checkout run `npm ci` using the mobile lockfile.
3. Use the AWS API configured in [src/config.ts](reloop/src/config.ts). No credentials, database setup, or local backend are needed. Leave existing environment files alone. If a local URL overrides the default, set `EXPO_PUBLIC_API_BASE_URL` to an empty string for the Expo process only.
4. Start `npx expo start --go --lan` in a persistent interactive terminal. Wait for Metro to be ready. Show the QR code and the actual `exp://` link printed by Expo. Keep the process running after replying.
5. If the phone cannot connect, check Wi-Fi, local network permissions, and firewall access. Ask before exposing the dev server through a tunnel. If approved, restart with `npx expo start --go --tunnel` and share the new QR code and link.

Photo recognition sends selected images to the deployed AWS service. See the [mobile README](reloop/README.md) for manual setup, data sources, and tests.
