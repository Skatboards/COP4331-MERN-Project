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

`src/config/public.ts` validates public configuration before the first API request. `EXPO_PUBLIC_API_URL` must be an absolute HTTP or HTTPS URL without credentials, a query, or a fragment. `EXPO_PUBLIC_ENVIRONMENT` must be `development`, `preview`, or `production`. There is deliberately no production fallback: a missing or malformed value stops startup instead of silently contacting production. The source retains preview and production variants for future use, but the current EAS setup builds only the development variant.

The selected environment also controls the native identity in `app.config.ts`:

| Environment | Display name | Android application ID | iOS bundle identifier | URL scheme |
| --- | --- | --- | --- | --- |
| `development` | Sweeple Dev | `com.example.sweeple.dev` | `com.example.sweeple.dev` | `mobile-dev` |
| `preview` | Sweeple Preview | `com.example.sweeple.preview` | `com.example.sweeple.preview` | `mobile-preview` |
| `production` | Sweeple | `com.example.sweeple` | `com.example.sweeple` | `mobile` |

The `com.example.sweeple` identifiers are temporary placeholders and are not intended to imply ownership by a developer or organization. They are sufficient for the current internal development build. Replace the applicable variants with identifiers controlled by the publishing organization before registering the app with Apple or Google or creating store-distribution builds. Store identifiers should be treated as permanent once an app is distributed.

The supported public configuration variants are:

| Expo environment | `EXPO_PUBLIC_ENVIRONMENT` | `EXPO_PUBLIC_API_URL` |
| --- | --- | --- |
| `development` | `development` | Developer-selected local, LAN, or development URL |
| `preview` | `preview` | Stable preview API URL |
| `production` | `production` | Stable production API URL |

Only the `development` row needs to be created as an EAS environment now; preview and production are deferred with their distribution profiles. Pull the development environment into a gitignored local file from the `mobile` directory with:

```sh
npx eas-cli@latest env:pull --environment development --path .env.local
```

Machine-specific `.env`, `.env.*`, and `.env*.local` files are ignored by the repository; only `.env.example` is committed. Verify the resolved development configuration before building:

```sh
EXPO_PUBLIC_API_URL=https://development-api.example.com/api \
EXPO_PUBLIC_ENVIRONMENT=development \
npx expo config --type public
```

Every value available to application code or `app.config.ts` is public. Backend credentials (`JWT_SECRET`, database, SMTP, OAuth, SSH, and deployment credentials), `EAS_TOKEN`, and signing credentials belong only in backend, CI, or EAS secret storage. Do not put them in `EXPO_PUBLIC_*`, Expo config `extra`, or application source.

The backend remains authoritative for the current board through `/boards/today`. The narrow public `/api/config` response supplies `launchDate` and `boardTimezone`; it must never contain secrets. Expo Update delivery is not configured in the current development-only scope. Native dependencies, permissions, schemes, plugins, identifiers, and Expo SDK changes require a new development build.

The mobile app stores the last validated `/api/config` response in AsyncStorage for 24 hours. After that TTL it sends the stored ETag in `If-None-Match`; a `304 Not Modified` refreshes the cache timestamp without downloading the configuration again. A validated stale value is used when the device is offline, while malformed server responses are rejected and never replace the cache. Code that must check immediately can call `refreshRuntimeConfig()` from `src/api/config.ts`.

## EAS development build setup

The repository defines one `development` profile in `eas.json`. It produces an internally distributed Expo development client using the EAS `development` environment and remote signing credentials. Preview builds, production builds, store submission, and Expo Update channels are intentionally outside the current scope.

Project creation and signing are account-bound setup tasks and are deliberately not automated by source control. An Expo project owner should complete the following once from `mobile/`:

1. Supply valid development values through `.env.local`, sign in, and create or link the Expo project:

   ```sh
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

2. Record the resulting UUID as `EXPO_PROJECT_ID` in the EAS `development` environment. Set `EXPO_OWNER` there only when the project owner must be explicit. These identifiers are public metadata, not credentials.
3. Add `EXPO_PUBLIC_ENVIRONMENT=development` and the development `EXPO_PUBLIC_API_URL` to the EAS `development` environment.
4. Run the first development build interactively for each target platform so EAS can create or select remote signing credentials:

   ```sh
   npx eas-cli@latest build --profile development --platform android
   npx eas-cli@latest build --profile development --platform ios
   ```

The repository never stores an Expo password, account session, or signing key. EAS manages the remote signing credentials used by this profile.

## Mobile development build workflow

`Mobile Development Build` is a manually dispatched GitHub Actions workflow independent of the backend Docker deployment. It installs dependencies and requires lint, type checking, unit and backend-contract tests, Expo Doctor, and a web bundle export to pass before it requests an internal development build.

Store the mobile build credentials and project metadata in the protected GitHub environment `production`:

| Name | Storage | Required |
| --- | --- | --- |
| `EAS_TOKEN` | Environment secret | Yes |
| `EXPO_PROJECT_ID` | Environment variable | Yes |
| `EXPO_OWNER` | Environment variable | Only when ownership must be explicit |

The GitHub `production` environment protects access to these CI values; it does not change the EAS build profile or API environment, which remain `development`. `EAS_TOKEN` is mapped to the `EXPO_TOKEN` name expected by EAS CLI only inside the build job. Do not place it in `EXPO_PUBLIC_*`, Expo config `extra`, or application source. The selected `development` build profile obtains the API URL and public environment from the EAS `development` environment.

After the first interactive build and GitHub environment setup, manually dispatch the workflow and choose Android, iOS, or both. Install the resulting development build on a physical device and verify startup, sign-in and account creation, OAuth return handling, today's board, archive/random play, progress restoration, and the development API origin.

Adding preview or production distribution, store submission, or over-the-air update channels is deferred until the application owner is ready to define a release process. See Expo's documentation for [EAS build profiles](https://docs.expo.dev/build/eas-json/), [environments](https://docs.expo.dev/eas/environment-variables/), and [CI authentication](https://docs.expo.dev/build/building-on-ci/).

## Cleanup

Stop the development stack without deleting dependency or database volumes:

```powershell
docker compose -f compose.dev.yaml --profile mobile down
```

Docker Desktop also provides stop and delete controls. Deleting the `mobile_node_modules` or `mobile_expo_cache` volumes is safe but causes dependencies or caches to be repopulated the next time the service starts. Do not delete `mongo_data` unless the development database is intentionally disposable.
