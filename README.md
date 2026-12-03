# Bupa Australia Coding Challenge

A .NET 10 API and React application that displays books grouped by their owners' age, with an optional hardcover-only filter.

## Run with Docker Compose

Requirements: Docker Engine or Docker Desktop with the Compose plugin.

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). The frontend is served by Nginx and proxies `/api/` requests to the backend over the private Compose network. Only the frontend port is published to the host.

Configure the published frontend port and Bupa API base URL with environment variables:

```sh
FRONTEND_PORT=3000 BUPA_API_BASE_URL=https://digitalcodingtest.bupa.com.au/ docker compose up --build
```

On PowerShell, set `$env:FRONTEND_PORT` and `$env:BUPA_API_BASE_URL` before running Compose.

## Continuous integration

The [CI workflow](./.github/workflows/ci.yml) runs backend and frontend quality checks, deterministic end-to-end tests, and Docker image builds on pushes and pull requests targeting `main`. It can also be started manually. Automated tests use controlled fixtures and do not require credentials or access to the live Bupa API.

## Frontend checks

From `frontend/`:

```sh
npm ci
npm run test
npm run test:e2e
npm run lint
npm run typecheck
npm run build
```

Install the Playwright browser before running the end-to-end suite for the first time:

```sh
npx playwright install chromium
```
