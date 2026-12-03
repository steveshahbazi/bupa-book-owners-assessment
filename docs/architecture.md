# Architecture

## Component diagram

The browser uses a relative URL. In local development Vite proxies API requests to ASP.NET Core; in Compose, Nginx proxies them over the private container network.

```mermaid
flowchart LR
    Browser["Browser - React SPA"]
    Proxy["Vite dev proxy or Nginx"]
    Api["ASP.NET Core API<br/>BooksController"]
    Application["Application<br/>BookCatalogService"]
    Domain["Domain<br/>Book, BookOwner, AgeCategory"]
    Infrastructure["Infrastructure<br/>BookOwnerClient"]
    Bupa["Bupa book owners API"]

    Browser -->|"GET /api/v1/books/catalogue"| Proxy
    Proxy --> Api
    Api -->|"invokes catalog use case"| Application
    Application -->|"classifies and sorts"| Domain
    Application -. "IBookOwnerClient contract" .-> Infrastructure
    Infrastructure -->|"HTTPS GET /api/v1/bookowners"| Bupa
```

The dotted Application-to-Infrastructure edge represents runtime dispatch through the `IBookOwnerClient` contract. The compile-time dependency points the other way: Infrastructure implements the interface owned by Application.

## Runtime sequence

```mermaid
sequenceDiagram
    actor Visitor
    participant React as React SPA
    participant Hook as useBooks
    participant Fetch as booksApi
    participant API as ASP.NET Core API
    participant Catalog as BookCatalogService
    participant Client as BookOwnerClient
    participant Bupa as Bupa API

    Visitor->>React: Open catalogue or request a refresh
    React->>Hook: Load or refresh snapshot
    Hook->>Fetch: getBookCatalogueSnapshot(AbortSignal)
    Fetch->>API: GET /api/v1/books/catalogue
    API->>Catalog: GetCatalogSnapshotAsync(cancellationToken)
    Catalog->>Client: GetBookOwnersAsync(cancellationToken)
    Client->>Bupa: HTTPS GET /api/v1/bookowners
    Bupa-->>Client: Owners and books JSON
    Client-->>Catalog: Validated and mapped domain owners
    Catalog-->>API: All-books and hardcover views from the same owners
    API-->>Fetch: 200 snapshot response DTO
    Fetch-->>Hook: Validated BookCatalogSnapshot
    Hook-->>React: Replace the complete in-memory snapshot
    React-->>Visitor: Selected groups, counts, and filter state
    Visitor->>React: Select Get Books or Hardcover only
    React->>Hook: Change selected view
    Hook-->>React: Derive view from the loaded snapshot
    React-->>Visitor: Update headings and groups without a request
```

Selecting either filter never requests the API. A normal page load performs one active snapshot request, and the explicit refresh action performs another. The hook keeps a request identifier and `AbortController`; cleanup cancels work and late results from an obsolete request are ignored. To avoid a redundant request during React StrictMode's development effect replay, initial fetching is queued to a microtask and the first replayed effect cancels its scheduled work during cleanup. The manual browser reload after this change observed one catalogue request. Concurrent refresh attempts are ignored while a request is active.

## Snapshot consistency and freshness

`GET /api/v1/books/catalogue` calls `IBookOwnerClient` once per snapshot operation, then uses the existing age classification, flattening, filtering, and sorting rules to create both `allBooks` and `hardcoverBooks`. The response contains no owner records. Duplicate entries are preserved in both views; each hardcover entry corresponds to an entry in the all-books view.

The browser stores the last successful snapshot in memory. Filter changes switch views immediately, reduce network traffic, and cannot mix results from separate upstream responses. Initial load shows all books. Freshness is user-controlled: a successful explicit refresh atomically replaces both views, while a failed refresh retains the last complete snapshot. There is no background polling or server-side cache. The existing `GET /api/v1/books?hardcoverOnly=...` endpoint remains available for compatibility, but the frontend uses the snapshot endpoint.

## Dependency direction

```mermaid
flowchart LR
    Api["API"]
    Application["Application"]
    Infrastructure["Infrastructure"]
    Domain["Domain"]

    Api --> Application
    Api --> Infrastructure
    Infrastructure --> Application
    Infrastructure --> Domain
    Application --> Domain
```

An arrow means "has a compile-time project reference to". The project references are:

- **Domain** has no application project dependencies.
- **Application** references Domain and defines service/client contracts.
- **Infrastructure** references Application and Domain; it implements the external client using a typed `HttpClient`.
- **API** references Application and Infrastructure; composition and dependency injection occur at the application boundary.
- **Unit tests** reference the domain, application, and infrastructure projects under test.
- **Integration tests** reference the API and replace the upstream client with a deterministic fake.

The arrows above indicate compile-time references; runtime calls proceed through injected abstractions.

## Request lifecycle

1. The React `useBooks` hook starts with the all-books view selected and requests a complete snapshot.
2. The Fetch-based service calls the relative endpoint `/api/v1/books/catalogue`, validates both nested group shapes, and translates HTTP/network errors into safe user-facing messages.
3. Vite or Nginx forwards the request to ASP.NET Core. The controller propagates the request cancellation token to `IBookCatalogService`.
4. `BookCatalogService` invokes `IBookOwnerClient` once. The typed infrastructure client uses validated `BookOwnerApi` configuration to call Bupa, deserializes external DTOs, rejects missing required fields and negative ages, then maps values to immutable domain models.
5. The application service classifies owners aged 18 or above as adults and owners aged 0-17 as children. From the same owner collection it flattens each group's books, filters `Hardcover` case-insensitively for the second view, preserves duplicates, and sorts titles with a deterministic case-insensitive comparer.
6. The API maps both results to explicit response DTOs. React validates the response and atomically stores the snapshot.
7. React selects `allBooks` or `hardcoverBooks` locally. It updates group headings, counts, and titles together without another request. On explicit refresh, the previous snapshot stays visible until a complete replacement succeeds.

## Failure handling

| Failure                                                   | API behavior                                           | Frontend behavior                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Invalid Boolean query value on the compatibility endpoint | 400 ProblemDetails                                     | Not applicable to the snapshot controls                                                                   |
| Upstream HTTP/network error or invalid upstream JSON/data | 502 ProblemDetails with a safe, generic detail         | On initial load, show an error and Retry without results; on refresh, retain the previous snapshot and explain it. |
| Upstream timeout                                          | 504 ProblemDetails                                     | Same initial-load versus refresh-failure behavior as above.                                               |
| Caller aborts a request                                   | Cancellation is not reported as an upstream timeout   | Ignore aborted/obsolete completion; preserve existing snapshot.                                           |
| Empty upstream array or no matching titles                | 200 with valid empty arrays in both views              | Show both groups with meaningful empty states; do not treat empty as a failure.                           |

The HTTP resilience handler has a bounded retry policy for transient GET failures, a five-second attempt timeout, and a 15-second total request timeout. The `HttpClient` timeout is disabled so that the resilience handler owns the timeout budget. The policy was not changed for snapshot support. Upstream response bodies and owner details are not included in API error responses or structured logs.

`GET /health` reports API liveness only; it deliberately does not make an upstream request. Automated tests use fake clients, synthetic data, and Playwright route interception, so they do not depend on Bupa availability. The live probes and their aggregate findings are recorded in the README's **Confirmed live API observations** section; the observations are limited and do not predict future upstream behavior.
