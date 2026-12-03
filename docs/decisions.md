# Architecture decisions

This document records the choices made for the scope of the Bupa Book Owners assessment. It does not imply that the current application has production authentication, deployment automation, or operational monitoring.

## Why ASP.NET Core and React

The assessment calls for an ASP.NET Core Web API and a React TypeScript frontend. ASP.NET Core provides typed HTTP contracts, dependency injection, cancellation support, and a straightforward integration-test host. React with TypeScript provides local component state and a clear UI boundary around the catalogue interactions. Vite keeps the frontend build and development proxy small.

## Why a Backend for Frontend

The React app calls an application-specific API rather than the external Bupa service directly. This keeps the browser contract stable, centralizes upstream configuration and error handling, avoids exposing upstream details to the UI, and gives development and production a same-origin API path. The BFF is an API layer in this solution, not a separately deployed service.

## Why lightweight Clean Architecture

The domain models and catalogue rules are independent from HTTP and React. The Application layer owns the catalogue use case and the `IBookOwnerClient` contract. Infrastructure handles external HTTP, deserialization, validation, and mapping. The API composes the services and exposes response DTOs.

This is deliberately lightweight: direct interfaces and dependency injection are enough for the current use case. MediatR, generic repositories, and additional layers would add indirection without a requirement to justify them.

## Why business rules run on the server

Age classification, flattening, filtering, and sorting are shared behavior for the endpoint and are easier to test in one place. Returning already-grouped title arrays keeps the browser response small and prevents the UI from becoming another source of business-rule drift. The frontend receives neither owner records nor upstream DTOs.

## Why filters use a catalogue snapshot

The browser initially requests `GET /api/v1/books/catalogue`. The application calls the upstream client once for that snapshot and derives both the all-books and hardcover-only views from the same owner collection, reusing the existing server-side rules. This prevents the two displayed views from reflecting separate upstream responses. It also removes a request for every filter switch: React changes the selected view and headings locally, immediately.

The trade-off is freshness. The in-memory snapshot represents the last successful load, not a live feed. Users can request an explicit refresh; the frontend replaces both views together only when the complete request succeeds. If refresh fails, it keeps the last good snapshot and explains that older results are being shown. The frontend does not poll automatically, and the backend does not cache upstream responses.

## Why there is no database

The feature is read-only and the external Bupa API is the source of truth. No write, historical reporting, or offline requirement has been established. Persisting a second copy would introduce synchronization, ownership, retention, and freshness decisions without solving a current need.

## Why there is no Redux

The filter, request, and displayed catalogue belong to one feature. The `useBooks` hook manages this state, cancellation, retries, and stale-response protection. There is no cross-application state requirement that justifies a global store.

## Why there is no CQRS or microservices split

The application has one read-oriented catalogue use case and one API. Separate command/query infrastructure or separately deployed services would not provide a useful boundary at this scale. The project keeps the API and external client separated through project dependencies and interfaces instead.

## Why automated tests mock the external API

Unit and integration tests use deterministic fakes, and browser tests intercept requests. This makes tests repeatable and independent of public network availability, upstream throttling, changing production data, and credentials. A separate manual smoke test can check the live integration without making CI nondeterministic.

## Why caching is not initially implemented

The browser keeps one successful snapshot in memory for the current page so filter changes are immediate; this is UI state, not a shared or server-side cache. Each explicit refresh gets a new upstream snapshot. No cross-user freshness, staleness, or invalidation policy has been agreed. A server-side cache could make results stale or hide upstream recovery/failure. If traffic or upstream limits require one, first agree a freshness interval and ensure both views always derive from the same cached source data.

## Confirmed upstream observations

A small set of direct probes on 2026-12-03 included changing valid owner/book counts and an HTTP 200 response that was not a valid owner array. Local requests correspondingly returned both successful grouped results and a safe 502 for invalid upstream data. Two upstream 429 responses were later observed during limited manual browser testing; the existing bounded retry policy recovered both on its next attempt. No timeout was observed. This confirms changing data, malformed-success responses, and occasional rate limiting as possible upstream conditions, but does not prove that the 429s caused the originally reported behavior. Aggregate status, duration, and counts are listed in the README. No raw owner data or titles were recorded.

## Assumptions

- Age 18 is the adult boundary; ages 0-17 are children.
- Negative ages indicate invalid upstream data and are rejected.
- Duplicate titles represent separate book entries and are preserved.
- Sorting is deterministic and case-insensitive.
- Hardcover matching is case-insensitive.
- Any other valid, non-empty book type is included in the all-books view.
- The external Bupa API is the source of truth; the application does not maintain production book records.
- Initial page load requests all books.
- Authentication and authorization are outside the assessment scope.
