# Sweeple Mobile Development

The Expo app can run from the optional `mobile` service in `compose.dev.yaml`. The service is designed for Docker Desktop plus any host editor: source files stay on the host, while Node dependencies and Expo cache files stay in Docker volumes.

The container is a development tool environment. Native Android/iOS builds and emulators remain on the host or in EAS; the container does not require Android Studio, Xcode, USB passthrough, or ADB passthrough.

## First-time Docker Desktop setup

1. Start Docker Desktop.
2. Copy the repository `.env.example` to `.env` and set a local `JWT_SECRET`.
3. From the repository root, create the opt-in mobile service and its backend dependencies:

   ```powershell
   docker compose -f compose.dev.yaml --profile mobile up -d --build mobile
   ```

4. Open Docker Desktop, select the Sweeple Compose project in **Containers**, and select `mobile`.

After the first Compose launch, Docker Desktop can start, stop, restart, inspect, and display logs for the service. Use the service's **Exec** tab to run the commands below. Source changes made in the host editor are immediately visible at `/app` in the container.

The mobile service intentionally remains idle until a developer launches Expo or a validation command. This keeps its Docker Desktop controls available without forcing one Expo mode on every developer.

## Validation from Docker Desktop Exec

Run these commands from `/app`:

```sh
npm run lint
npm run typecheck
npm test
npm run doctor
npm run export:web
```

`npm run validate` runs lint, type checking, and the Node test harness together. Tests under `mobile/tests/` cover date and archive behavior, board conversion and game state, elapsed timing, API errors, all public build environments, runtime-configuration caching, and representative backend response contracts. Compose mounts `backend/openapi.yaml` read-only so the same Docker test command also detects removed or renamed endpoints and response fields used by mobile.

The GitHub Actions check named **Mobile quality and contracts** repeats `npm ci`, lint, type checking, tests, Expo Doctor, and a web export for every pull request to `main`. Add that check (or the downstream **Docker Compose** check, which depends on it) to the repository's `main` branch protection rules so a failing mobile check blocks merging. GitHub branch protection is account-level configuration and is not stored in this checkout.

These container commands are the project's reproducible validation source of truth. A host editor may still provide its own TypeScript or ESLint integration, but host extensions do not execute inside this Docker Desktop container.

## Browser testing

In the `mobile` service's **Exec** tab, run:

```sh
npm run web
```

Then open [http://localhost:8081](http://localhost:8081) from the host browser. Docker publishes container port `8081` through `MOBILE_METRO_PORT`; if that variable is changed, use the selected host port instead.

The default `MOBILE_API_URL=http://localhost:3000/api` and `MOBILE_ENVIRONMENT=development` values work for host-browser testing because the JavaScript executes in the browser on the host. Compose maps them to `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_ENVIRONMENT`. Both values are public and embedded in the Expo bundle; never put a secret in either variable or any other `EXPO_PUBLIC_*` variable.

## Physical-device testing

A phone cannot use the container's `localhost`, and an Expo tunnel only tunnels Metro—not the backend API. Before starting the Compose project for physical-device testing:

1. Set `MOBILE_API_URL` in the root `.env` to a non-production backend URL reachable by the phone, such as `http://192.168.1.10:3000/api` on the same trusted LAN or a secured HTTPS tunnel.
2. Recreate the service so Compose supplies the new public value:

   ```powershell
   docker compose -f compose.dev.yaml --profile mobile up -d --force-recreate mobile
   ```

3. In Docker Desktop **Exec**, start Metro with a tunnel:

   ```sh
   npm run start:tunnel
   ```

4. Scan the displayed QR code with the appropriate Expo client or development build.

Do not set `MOBILE_API_URL` to the Compose hostname `backend`: only other containers can resolve that name. Do not use `localhost` for a physical phone because it refers to the phone itself. The backend remains published on host port `3000` by default.

## Direct host workflow

Developers with Node 24 installed may still work without Docker. Copy `.env.example` to `.env.local`, select a non-production API, and then start Expo:

```sh
npm ci
npm run start
```

Expo Router screens are under `src/app/`. The project follows the Expo SDK 58 development-server and environment-variable behavior documented in the [Expo CLI reference](https://docs.expo.dev/more/expo-cli/) and [Expo environment-variable guide](https://docs.expo.dev/guides/environment-variables/).

## Configuration environments

`src/config/public.ts` validates public configuration before the first API request. `EXPO_PUBLIC_API_URL` must be an absolute HTTP or HTTPS URL without credentials, a query, or a fragment. `EXPO_PUBLIC_ENVIRONMENT` must be `development`, `preview`, or `production`. There is deliberately no production fallback: a missing or malformed value stops startup instead of silently contacting production.

The selected environment also controls the native identity in `app.config.ts`:

| Environment | Display name | Android application ID | iOS bundle identifier | URL scheme |
| --- | --- | --- | --- | --- |
| `development` | Sweeple Dev | `com.example.sweeple.dev` | `com.example.sweeple.dev` | `mobile-dev` |
| `preview` | Sweeple Preview | `com.example.sweeple.preview` | `com.example.sweeple.preview` | `mobile-preview` |
| `production` | Sweeple | `com.example.sweeple` | `com.example.sweeple` | `mobile` |

The `com.example.sweeple` identifiers are temporary placeholders and are not intended to imply ownership by a developer or organization. Replace all three variants with identifiers controlled by the publishing organization before registering the app with Apple or Google, creating distribution builds, or publishing to a store. Store identifiers should be treated as permanent once an app is distributed.

Keep the production API URL stable and use a separate preview backend. The intended EAS environment values are:

| Expo environment | `EXPO_PUBLIC_ENVIRONMENT` | `EXPO_PUBLIC_API_URL` |
| --- | --- | --- |
| `development` | `development` | Developer-selected local, LAN, or development URL |
| `preview` | `preview` | Stable preview API URL |
| `production` | `production` | Stable production API URL |

After the Expo project is initialized, create these non-secret variables in the matching EAS environments. Pull one environment into a gitignored local file from the `mobile` directory with:

```sh
npx eas-cli@latest env:pull --environment development --path .env.local
```

Machine-specific `.env`, `.env.*`, and `.env*.local` files are ignored by the repository; only `.env.example` is committed. Verify the resolved native/public configuration for each environment before building:

```sh
EXPO_PUBLIC_API_URL=https://preview-api.example.com/api \
EXPO_PUBLIC_ENVIRONMENT=preview \
npx expo config --type public
```

Every value available to application code, `app.config.ts`, or an Expo Update is public. Backend credentials (`JWT_SECRET`, database, SMTP, OAuth, SSH, and deployment credentials), `EAS_TOKEN`, and signing credentials belong only in backend, CI, or EAS secret storage. Do not put them in `EXPO_PUBLIC_*`, Expo config `extra`, or application source.

The backend remains authoritative for the current board through `/boards/today`. The narrow public `/api/config` response supplies `launchDate` and `boardTimezone`; it must never contain secrets. Expo Updates may change compatible JavaScript, assets, and public values, but native dependencies, permissions, schemes, plugins, identifiers, and Expo SDK changes require a new binary with a compatible runtime policy.

The mobile app stores the last validated `/api/config` response in AsyncStorage for 24 hours. After that TTL it sends the stored ETag in `If-None-Match`; a `304 Not Modified` refreshes the cache timestamp without downloading the configuration again. A validated stale value is used when the device is offline, while malformed server responses are rejected and never replace the cache. Code that must check immediately can call `refreshRuntimeConfig()` from `src/api/config.ts`.

## Cleanup

Stop the development stack without deleting dependency or database volumes:

```powershell
docker compose -f compose.dev.yaml --profile mobile down
```

Docker Desktop also provides stop and delete controls. Deleting the `mobile_node_modules` or `mobile_expo_cache` volumes is safe but causes dependencies or caches to be repopulated the next time the service starts. Do not delete `mongo_data` unless the development database is intentionally disposable.
