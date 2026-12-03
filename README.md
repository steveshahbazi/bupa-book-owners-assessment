# Bupa Book Owners

[![CI](https://github.com/steveshahbazi/bupa-book-owners-assessment/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/steveshahbazi/bupa-book-owners-assessment/actions/workflows/ci.yml)

A responsive React application backed by an ASP.NET Core API. It retrieves book owners from Bupa, groups their book titles by age category, and supports an optional hardcover-only view.

> The badge shows the latest GitHub Actions status. A remote workflow run has not been verified for this documentation update.

## Project overview

This repository implements the Bupa Australia Book Owners coding challenge. The browser calls a same-origin API; the API retrieves the upstream catalogue, validates and maps its response, applies the assessment rules, and returns only grouped book titles.

### Assessment requirements

- Retrieve owners and books from the Bupa book owners API.
- Classify owners aged 18 or over as Adults and owners aged 0-17 as Children.
- Flatten and alphabetically sort the titles within each age group.
- Support **Get Books** and **Hardcover only**; update headings for the selected view.
- Preserve duplicate entries and match `Hardcover` case-insensitively.
- Use `#0079c8` as the primary colour and stack the groups at widths of 600px or less.
- Provide an accessible, responsive interface.

## Screenshots

These screenshots were captured from the running local application at `http://127.0.0.1:5173/`, with the catalogue response available through its configured API proxy. The upstream catalogue can change, so the titles and counts shown are a snapshot.

**Desktop - 1280 x 900**

![Desktop view of Owners and Books showing adult and children book groups](docs/screenshots/books-desktop.png)

**Mobile - 390 x 844**

![Mobile view of Owners and Books with vertically stacked groups and filter buttons](docs/screenshots/books-mobile.png)

## Technology stack

| Area                       | Technology                                            |
| -------------------------- | ----------------------------------------------------- |
| API                        | ASP.NET Core Web API on .NET 10                       |
| Frontend                   | React, TypeScript, Vite, CSS Modules                  |
| Unit and integration tests | xUnit, ASP.NET Core `WebApplicationFactory`, Coverlet |
| Frontend tests             | Vitest, React Testing Library, jsdom                  |
| End-to-end tests           | Playwright and axe-core                               |
| Runtime                    | Docker Compose, Nginx                                 |
| CI                         | GitHub Actions                                        |

## Architecture overview

The frontend is a small Backend for Frontend (BFF): it calls the application API, not Bupa directly. The API owns upstream communication and business rules. The backend uses lightweight Clean Architecture boundaries and dependency injection without adding a mediator, persistence layer, or generic repository.

```mermaid
flowchart LR
    Browser["Browser - React SPA"]
    Api["ASP.NET Core API"]
    App["Application - BookCatalogService"]
    Domain["Domain - Book, BookOwner"]
    Infra["Infrastructure - typed HttpClient"]
    Bupa["Bupa book owners API"]

    Browser -->|"GET /api/v1/books"| Api
    Api --> App
    App -->|"uses domain rules"| Domain
    App -. "IBookOwnerClient abstraction" .-> Infra
    Infra -->|"HTTPS GET /api/v1/bookowners"| Bupa
```

In the dependency graph, the Infrastructure project implements the Application contract; at runtime that implementation is injected into the application service. See [docs/architecture.md](docs/architecture.md) for the component and sequence diagrams, request lifecycle, dependency direction, and failure handling. See [docs/decisions.md](docs/decisions.md) for design choices and trade-offs.

### Repository structure

```text
backend/
  Dockerfile
  Bupa.BookOwners.sln
  Directory.Build.props
  src/
    Bupa.BookOwners.Domain/
    Bupa.BookOwners.Application/
    Bupa.BookOwners.Infrastructure/
    Bupa.BookOwners.Api/
  tests/
    Bupa.BookOwners.UnitTests/
    Bupa.BookOwners.IntegrationTests/
frontend/
  Dockerfile
  nginx/
  src/
    components/
    hooks/
    models/
    services/
    styles/
    test/
  e2e/
    fixtures/
docs/
  architecture.md
  decisions.md
  screenshots/
.github/
  workflows/ci.yml
```

## Prerequisites

- .NET 10 SDK
- Node.js 22 and npm
- Docker Engine or Docker Desktop with the Compose plugin for container use
- Chromium and Playwright system dependencies for local end-to-end tests

## Local development

Run the API and frontend in separate terminals from the repository root.

**Terminal 1 - API**

```sh
dotnet restore backend/Bupa.BookOwners.sln
dotnet run --project backend/src/Bupa.BookOwners.Api/Bupa.BookOwners.Api.csproj --launch-profile http
```

The API listens at `http://localhost:5172` with the `http` launch profile. The development API reference is available at `http://localhost:5172/swagger`; `/health` is a liveness endpoint and does not check the upstream Bupa API.

**Terminal 2 - frontend**

```sh
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/health` to the backend at `http://localhost:5172` by default. Override the development proxy target with `API_PROXY_TARGET` when the API is running elsewhere.

## Docker Compose quick start

From the repository root:

```sh
docker compose up --build
```

Open `http://localhost:8080`. Nginx serves the frontend and proxies `/api/` to the backend on the private Compose network. Only the frontend port is published.

Optional configuration:

```sh
FRONTEND_PORT=3000 BUPA_API_BASE_URL=https://digitalcodingtest.bupa.com.au/ docker compose up --build
```

In PowerShell, set `$env:FRONTEND_PORT` and `$env:BUPA_API_BASE_URL` before running Compose. Stop the services with `docker compose down`.

## API

| Method and path                         | Description                                                               |
| --------------------------------------- | ------------------------------------------------------------------------- |
| `GET /api/v1/books?hardcoverOnly=false` | Get all titles grouped by owner age. `hardcoverOnly` defaults to `false`. |
| `GET /api/v1/books?hardcoverOnly=true`  | Get only hardcover titles, still grouped by owner age.                    |
| `GET /health`                           | API liveness status; does not probe Bupa.                                 |

For local development, the API base address is `http://localhost:5172`.

```sh
curl "http://localhost:5172/api/v1/books?hardcoverOnly=false"
```

The response contains title arrays only. The values below are placeholders illustrating the contract, not production catalogue data:

```json
{
    "adults": ["<adult title>"],
    "children": ["<child title>"]
}
```

An empty catalogue returns HTTP 200 with both arrays empty. Invalid query values return 400, upstream or invalid-response failures return 502, and upstream timeouts return 504. Error responses use ProblemDetails without exposing upstream response bodies.

## Configuration reference

| Setting                      | Default                                   | Purpose                                                                                |
| ---------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `BookOwnerApi__BaseUrl`      | `https://digitalcodingtest.bupa.com.au/`  | External API base URL.                                                                 |
| `BookOwnerApi__EndpointPath` | `/api/v1/bookowners`                      | External book owners endpoint.                                                         |
| `BUPA_API_BASE_URL`          | `https://digitalcodingtest.bupa.com.au/`  | Compose setting mapped to `BookOwnerApi__BaseUrl`.                                     |
| `FRONTEND_PORT`              | `8080`                                    | Host port published by Compose for Nginx.                                              |
| `API_PROXY_TARGET`           | `http://localhost:5172`                   | Vite development proxy target.                                                         |
| `Cors__AllowedOrigins__0`    | Not configured (CORS middleware disabled) | Optional API CORS origin. Same-origin development and Compose use do not require CORS. |

The API validates its external API options at startup. Supply overrides through environment variables or local, untracked configuration; do not commit secrets.

## Testing and verification

### Backend

```sh
dotnet tool restore
dotnet restore backend/Bupa.BookOwners.sln
dotnet format backend/Bupa.BookOwners.sln --verify-no-changes
dotnet build backend/Bupa.BookOwners.sln --configuration Release
dotnet test backend/Bupa.BookOwners.sln --configuration Release --collect:"XPlat Code Coverage" --results-directory backend/TestResults --logger trx
```

The repository-local ReportGenerator tool is registered in `dotnet-tools.json`. To generate HTML and text-summary reports after tests:

```sh
dotnet tool run reportgenerator -- "-reports:backend/TestResults/**/coverage.cobertura.xml" "-targetdir:backend/coverage/report" "-reporttypes:Html;TextSummary"
```

### Frontend and end-to-end

From `frontend/`:

```sh
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npx playwright install chromium
npm run test:e2e
```

Automated tests use deterministic fakes, fixtures, and Playwright request interception; they do not depend on Bupa being available.

### Last local measurements

Results below were measured locally on 2026-12-03; they are not a claim that the remote GitHub Actions workflow passed.

| Suite                           | Result                              | Measured coverage                                                |
| ------------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| .NET unit and integration tests | 43 passed (17 unit, 26 integration) | 74.5% lines, 59.0% branches                                      |
| Vitest                          | 14 passed                           | 88.46% lines, 74.07% branches, 88.88% statements, 100% functions |
| Playwright                      | 6 passed                            | Not applicable                                                   |

Coverage is a snapshot of the measured test run and can change with source, SDK, and instrumentation updates. The current [CI workflow](.github/workflows/ci.yml) publishes test and coverage artifacts and builds both container images. It has not been verified on GitHub in this update.

## Accessibility

- Semantic headings, book lists, and real buttons support assistive technology and keyboard use.
- Filter selection is exposed with `aria-pressed`; selection is also indicated with a check mark.
- Loading and error states use accessible status/alert announcements; retry is a keyboard-operable button.
- Visible focus styles, responsive controls, and contrast-aware colours are used.
- Playwright includes an axe-core accessibility check; responsive tests check the 600px breakpoint and horizontal overflow.

## Error handling and resilience

The typed .NET HTTP client validates upstream data and maps it to domain models. A bounded resilience handler retries transient GET failures with attempt and total-request timeouts. The API returns stable ProblemDetails for upstream failures and timeouts, while the React client validates response shapes, handles network failures, and offers retry without displaying raw exception details. Request cancellation is propagated and treated separately from upstream timeouts.

The frontend cancels obsolete requests when filters change, preventing stale results from replacing a newer selection. Empty results are rendered as valid empty groups rather than treated as errors.

## Security considerations

- No credentials or production catalogue data are stored in the repository.
- Upstream traffic uses HTTPS by default and certificate validation is not disabled.
- Structured logs record status, duration, and counts without logging owner names or raw upstream response bodies.
- API errors do not expose stack traces or upstream response content.
- Compose keeps the API on a private network; Nginx proxies same-origin requests and applies response security headers.
- CORS is restricted to configured origins. Authentication and authorization are not implemented because they are outside the assessment scope; do not expose the service publicly without an access-control decision.

## Assumptions

- Age 18 is the adult boundary; ages 0-17 are children.
- Negative ages are invalid upstream data.
- Duplicate titles represent separate book entries and are preserved.
- Sorting is deterministic and case-insensitive.
- Hardcover matching is case-insensitive.
- Other valid, non-empty book types appear in the all-books view.
- The external Bupa API is the source of truth; no local production book catalogue is maintained.
- Initial page load displays all books.
- Authentication and authorization are outside the assessment scope.

## Architecture decisions and trade-offs

This assessment uses a small BFF and lightweight Clean Architecture because it needs one read use case, a clear domain boundary, and external API isolation without distributed-system scaffolding. Application state is kept in a custom React hook; the service is read-only and has no database.

Further rationale is documented in [docs/decisions.md](docs/decisions.md).

## Production readiness and future improvements

This is an assessment implementation, not a production-readiness certification. Before a public deployment, decide whether to add:

- Authentication and authorization based on the deployment's users and data-access requirements.
- Distributed tracing, metrics, and operational monitoring.
- Rate limiting appropriate to expected traffic and upstream limits.
- Upstream caching only after agreeing a freshness and invalidation policy.
- Dependency and container vulnerability scanning.
- Environment-specific deployment automation and secret management.
- Operational alerting and explicit service-level objectives.

These controls are intentionally not added without requirements, deployment context, or operational ownership.

## AI assistance

AI assistance was used during implementation, testing, CI setup, and documentation. Changes and local verification results were reviewed in the development workflow. Confirm that this disclosure and use of AI comply with the assessment submission policy.
