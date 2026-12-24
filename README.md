# PulseWatch

Uptime monitor with incident tracking, built with the MERN stack.

- Sign up, log in and add the URLs you want to watch.
- Each active URL is checked every minute.
- An incident opens after 3 failed checks in a row and resolves on the next successful check.
- Acknowledge incidents to record when someone started working on them.
- The dashboard shows uptime, response times, MTTA and MTTR.
- Each account has a public status page that shows only the monitors you choose.

## Technologies
MongoDB, Express.js, React.js, Node.js and Docker Compose. The client also uses React Router, TanStack Query and Recharts.

## Run with Docker
Requires Docker with Compose.

1. Create the settings file:

   ```bash
   cp .env.example .env
   ```

2. Generate a secret and set it as `JWT_SECRET` in `.env`:

   ```bash
   openssl rand -hex 32
   ```

3. Start the app:

   ```bash
   docker compose up --build -d
   ```

Open http://localhost:8080. Stop with `docker compose down`. Data is kept in a Docker volume.

`compose.yaml` uses MongoDB 7.0 because MongoDB 8 does not start on some recent Linux kernels.

## Try it
1. Create an account and add `https://example.com`. It shows **Up** within about a minute.
2. Add `https://nope.invalid`. After 3 failed checks it shows **Down** and an incident opens.
3. Open **Incidents** and acknowledge it.
4. Edit that monitor and change its URL to `https://example.com`. The incident resolves on the next check.
5. Tick **Show on the public status page** for a monitor, then open **Status page** from the sidebar.

## Settings
Set these in `.env`.

| Name | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | none, required | Signs login cookies. At least 32 characters. |
| `APP_PORT` | `8080` | Port the app is served on. |
| `COOKIE_SECURE` | `false` | Set to `true` when the app is served over HTTPS. |
| `ALLOW_PRIVATE_ADDRESSES` | `false` | Lets monitors check private and loopback addresses. For local testing only. |
| `MONGOMS_SYSTEM_BINARY` | none | Tests only: path to a local MongoDB 7.0 binary, used instead of downloading one. |

## Tests
```bash
cd server && npm ci && npm test
```

The tests use a temporary MongoDB 7.0, which is downloaded on the first run unless `MONGOMS_SYSTEM_BINARY` is set. The client has no automated tests. CI runs the server tests and builds the Docker images.

## Architecture
The browser talks to nginx, which serves the React build and forwards `/api` to Express. Express stores data in MongoDB. Only nginx is exposed to the host.

The checker runs inside the Express server. For each active monitor it requests the URL, saves the result, and opens or resolves an incident. A unique index in MongoDB allows only one open incident per monitor.

Server code is in `server/src`: `routes` validate requests, `controllers` build responses, `services` hold the logic and `models` define the data.

## API
All routes start with `/api`. Everything except signup, login, logout, health and public status needs the login cookie. Errors look like `{ "error": "...", "fields": { } }`, where `fields` appears only for invalid input.

| Method and path | Purpose |
|---|---|
| `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout` | Create an account, log in, log out |
| `GET /auth/me` | The logged-in user |
| `GET /monitors`, `POST /monitors` | List or add monitors |
| `GET`, `PATCH`, `DELETE /monitors/:id` | Read, edit, pause or delete a monitor |
| `GET /monitors/:id/stats?range=24h` | Uptime, response time and chart points. Range is `24h`, `7d` or `30d`. |
| `GET /incidents?status=&monitorId=&page=` | List incidents, newest first |
| `POST /incidents/:id/acknowledge` | Acknowledge an open incident |
| `GET /dashboard` | Totals for the account |
| `GET /status/:slug` | Public status page data |
| `GET /health` | Whether the API and database are working |

## How the figures are calculated

| Figure | Meaning |
|---|---|
| Up | The final response is 2xx or 3xx, within 10 seconds and 5 redirects. Anything else is a failure. |
| Uptime | Successful checks divided by all recorded checks. Time when a monitor is paused or PulseWatch is not running is not counted. |
| Average response | Successful checks only. |
| MTTA | Average time from an incident opening to being acknowledged. |
| MTTR | Average time from an incident opening to being resolved. |

MTTA and MTTR cover incidents opened in the last 30 days. Incidents not yet acknowledged are left out of MTTA, and unresolved ones are left out of MTTR. An incident opens at the third failure, so the first two minutes or so of an outage are not included. Checks are deleted after 30 days; incidents are kept until their monitor is deleted.

## Security
- Passwords are hashed with bcrypt. The login cookie is `httpOnly` and `SameSite=Lax`.
- Login, signup and the public status page are rate limited.
- Users can only reach their own monitors and incidents.
- The checker refuses private, loopback and link-local addresses, including after DNS lookups and redirects.
- The public status page shows monitor names, status, uptime and incident times. It never shows URLs or account details.

## Known limits
- Run only one server container. A second one would repeat every check.
- Each account can have up to 50 monitors.
- If every site times out, one server can check about 120 monitors a minute. Beyond that, some minutes are skipped.
- If the server loses its own internet connection, every monitor looks down.
- Pausing keeps the failure count. A monitor paused after 2 failures opens an incident on its first failed check after resuming.
- Logging out clears the cookie, but a copied login token keeps working until it expires after 7 days.
- Rate limits expect the included nginx to be the only proxy. With another proxy in front, change `trust proxy` in `server/src/app.js`, or all visitors will share one limit.
- There are no email or chat alerts, and no password reset.

## AI development experience
- **Claude Code** created the initial skeleton (Docker, base Express and React apps, CI) and the prompts in `docs/CODE0_PROMPTS.md`. It operated the Code0 panel, and it reviewed and tested each phase. It also wrote the later interface redesign directly, without Code0: the landing page, sidebar, dialogs, uptime bars, styles and dark mode colours.
- **Code0** planned the features and built them in phases: accounts, monitors, the checker and incidents, statistics and the public status API, the React app, and this documentation.

### My Code0 activities
<!-- TODO (project owner): replace this section with your own 3 to 5 activities and screenshots. Use docs/CODE0_LOG.md for notes. -->

> **To be completed by the project owner:** 3 to 5 Code0 activities, with screenshots.
