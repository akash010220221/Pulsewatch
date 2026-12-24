# PulseWatch

Uptime monitor with incident tracking, built with the MERN stack.

> Status: project skeleton. Features are in development.

## Technologies
MongoDB, Express.js, React.js, Node.js and Docker Compose.

## Run with Docker
Requires Docker with Compose.

```bash
docker compose up --build -d
```

Open http://localhost:8080. To use another port, copy `.env.example` to `.env` and change `APP_PORT`.

Stop with `docker compose down`. Data is kept in a Docker volume.

## Tests
```bash
cd server && npm ci && npm test
```

## Architecture
The browser talks to nginx, which serves the React build and forwards `/api` to Express. Express stores data in MongoDB. Only nginx is exposed to the host.

## AI development experience
The initial skeleton (Docker, base Express and React apps, CI) and the prompts in `docs/CODE0_PROMPTS.md` were created with Claude Code, which was also used to operate the Code0 panel. Code0 activities are recorded in `docs/CODE0_LOG.md`.
