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

    Browser -->|"GET /api/v1/books"| Proxy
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

    Visitor->>React: Open catalogue or select a filter
    React->>Hook: Set selected filter
    Hook->>Fetch: getBooks(hardcoverOnly, AbortSignal)
    Fetch->>API: GET /api/v1/books?hardcoverOnly=...
    API->>Catalog: GetCatalogAsync(filter, cancellationToken)
    Catalog->>Client: GetBookOwnersAsync(cancellationToken)
    Client->>Bupa: HTTPS GET /api/v1/bookowners
    Bupa-->>Client: Owners and books JSON
    Client-->>Catalog: Validated and mapped domain owners
    Catalog-->>API: Sorted adults and children title groups
    API-->>Fetch: 200 JSON response DTO
    Fetch-->>Hook: Validated BookCatalog
    Hook-->>React: Current catalogue and loading state
    React-->>Visitor: Groups, counts, and selected filter
```

If a new filter is selected before the previous request completes, the hook aborts the obsolete request and only applies a result that matches the current request identifier.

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

1. The React `useBooks` hook starts with `hardcoverOnly=false`, so the initial request loads all titles.
2. The Fetch-based service calls the relative endpoint `/api/v1/books?hardcoverOnly=true|false`, validates the JSON response shape, and translates HTTP/network errors into safe user-facing messages.
3. Vite or Nginx forwards the request to the API. ASP.NET Core binds the optional Boolean query parameter (default `false`) and propagates the request cancellation token.
4. `BooksController` calls `IBookCatalogService`. `BookCatalogService` requests owners from `IBookOwnerClient`.
5. The typed infrastructure client uses validated `BookOwnerApi` configuration to call Bupa. It deserializes external DTOs, rejects missing required fields and negative ages, then maps values to immutable domain models.
6. The application service classifies owners aged 18 or above as adults and owners aged 0-17 as children. It flattens each group's books, optionally filters `Hardcover` case-insensitively, preserves duplicates, and sorts titles using a deterministic case-insensitive comparer.
7. The API maps the result to an explicit response DTO with `adults` and `children` arrays. React renders the groups and changes their headings based on the selected filter.

## Failure handling

| Failure                                                   | API behavior                                                                  | Frontend behavior                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Invalid Boolean query value                               | 400 ProblemDetails                                                            | Not applicable to the normal controls                        |
| Upstream HTTP/network error or invalid upstream JSON/data | 502 ProblemDetails with a safe, generic detail                                | Displays a friendly error and retry button                   |
| Upstream timeout                                          | 504 ProblemDetails                                                            | Displays a temporary-unavailability message and retry button |
| Caller aborts a request                                   | Cancellation is handled separately; it is not reported as an upstream timeout | Obsolete requests are ignored                                |
| Empty upstream array or no matching titles                | 200 with empty arrays                                                         | Shows both groups with meaningful empty states               |

The HTTP resilience handler has a bounded retry policy for transient GET failures, a five-second attempt timeout, and a 15-second total request timeout. The `HttpClient` timeout is disabled so that the resilience handler owns the timeout budget. Upstream response bodies and owner details are not included in API error responses or structured logs.

`GET /health` reports API liveness only; it deliberately does not make an upstream request. Automated tests use fake clients, synthetic data, and Playwright route interception, so they do not depend on Bupa availability.
