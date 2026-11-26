# Repository guidance

## Runtime and wiring
- Use Node **22.12+** for the locked dependencies (`puppeteer-core` requires it), despite the root manifest/README advertising 22.5+. SQLite is native `node:sqlite`, not an npm database driver.
- Run commands from the repository root. Install with `npm ci`; use `npm.cmd` instead of `npm` if Windows PowerShell blocks npm scripts.
- `npm start` runs Express; `npm run dev` uses Node's built-in watch mode. There is no frontend build, bundler, lint, formatter, or typecheck script.
- The backend is CommonJS; `public/js/*.js` are browser ES modules loaded directly by HTML. `test/package.json` makes the test scripts ES modules; do not switch the root package to ESM to accommodate them.
- `server/index.js` mounts API routes and serves `public/` on the same origin. Importing it also seeds the database and starts listening; it is not a side-effect-free app factory.
- Frontend entrypoints: home loads `app.js` + `home.js`; menu loads `app.js` + `menu.js`; admin loads only `admin.js`. Shared HTTP calls belong in `public/js/api.js`.

## Configuration and data
- `server/config.js` loads the root `.env` automatically if present. Relative `DB_PATH` values resolve against the repository root, not the shell's working directory.
- Importing `server/db.js` opens SQLite and runs `CREATE TABLE IF NOT EXISTS` with foreign keys and WAL enabled. There is no migration runner; editing that schema does not alter existing tables.
- Startup and `npm run seed` insert products **only when the products table is empty**; they neither reset data nor update existing products.
- Business details in `config.negocio` are not a frontend template: corresponding HTML content must be updated separately.

## Verification and pitfalls
- For `npm test`, start the server in a separate terminal with the same `PORT` and `ADMIN_TOKEN` as the tests; both suites now load root `.env` via `server/config.js`. Purchase tests run only when the server enables them.
- `npm run test:api` runs the real browser API module against the live server. `npm run test:ui` runs Puppeteer; `npm test` runs API then UI, stopping if API fails. These are custom script runners, with no single-test filtering implemented.
- Use a fresh, disposable database for tests (set the server's `DB_PATH` to a new path under `data/`). Tests write persistent orders/messages and assume seeded data: API uses product ID 1; UI expects 21 products, 5 category chips, 5 Repostería products, and 3 matches for `latte`.
- UI tests hardcode Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`; `puppeteer-core` does not download a browser. Screenshots go to ignored `test/capturas/`; unexpected console/page errors fail assertions.
- `npm run test:qente-001` starts its own servers with a temporary database and random token; checks disabled/enabled ordering and admin authorization. It accepts `CHROME_PATH`.
- **Do not run `npm run limpiar` on valuable data.** It deletes ALL order items, orders, and messages, not just test records. It opens `./data/qente.db` relative to the working directory and ignores `DB_PATH` and `.env`.

## API contracts easy to break
- In `public/js/api.js`, merge authorization headers with the default `Content-Type: application/json`; overwriting that header previously broke Express JSON parsing and has regression coverage.
- Order creation recalculates prices from SQLite and saves the order plus item snapshots in one transaction; browser cart prices are not authoritative.
- `PATCH /api/pedidos/:id/estado` is outside `/api/admin` but explicitly requires admin middleware; preserve that protection.
- Public ordering is disabled unless `PEDIDOS_PUBLICOS=true`; `/api/configuracion` exposes only that flag to the frontend. Keep backend enforcement even when UI controls are hidden. No default admin token exists; missing `ADMIN_TOKEN` closes admin API access with 503. See `docs/QENTE-001.md`.
