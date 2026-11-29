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

`npm run validate` runs lint, type checking, and the Node test harness together. The test harness currently reports zero tests until mobile tests are added; it will automatically discover Node-compatible test files later.

These container commands are the project's reproducible validation source of truth. A host editor may still provide its own TypeScript or ESLint integration, but host extensions do not execute inside this Docker Desktop container.

## Browser testing

In the `mobile` service's **Exec** tab, run:

```sh
npm run web
```

Then open [http://localhost:8081](http://localhost:8081) from the host browser. Docker publishes container port `8081` through `MOBILE_METRO_PORT`; if that variable is changed, use the selected host port instead.

The default `MOBILE_API_URL=http://localhost:3000/api` works for host-browser testing because the JavaScript executes in the browser on the host. The value is public and is embedded in the Expo bundle; never put a secret in it or in another `EXPO_PUBLIC_*` variable.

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

Developers with Node 24 installed may still work without Docker:

```sh
npm ci
npm run start
```

Expo Router screens are under `src/app/`. The project follows the Expo SDK 58 development-server and environment-variable behavior documented in the [Expo CLI reference](https://docs.expo.dev/more/expo-cli/) and [Expo environment-variable guide](https://docs.expo.dev/guides/environment-variables/).

## Cleanup

Stop the development stack without deleting dependency or database volumes:

```powershell
docker compose -f compose.dev.yaml --profile mobile down
```

Docker Desktop also provides stop and delete controls. Deleting the `mobile_node_modules` or `mobile_expo_cache` volumes is safe but causes dependencies or caches to be repopulated the next time the service starts. Do not delete `mongo_data` unless the development database is intentionally disposable.
