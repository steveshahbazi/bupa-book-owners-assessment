# Copilot Instructions

## Assessment requirements

- Implement the Bupa Australia Coding Challenge described at https://digitalcodingtest.bupa.com.au/.
- Retrieve books and their owners from https://digitalcodingtest.bupa.com.au/api/v1/bookowners.
- Classify owners aged 18 and above as Adults and owners aged 17 and below as Children.
- Flatten each group of books and sort book names alphabetically within that group.
- Support the Get Books and Hardcover only actions.
- Update group headings dynamically to reflect the displayed groups.
- Use `#0079c8` as the primary colour and `600px` as the mobile breakpoint.
- Provide a responsive, accessible user interface.
- Use ASP.NET Core Web API on .NET 10, React with TypeScript and Vite, lightweight Clean Architecture, xUnit and ASP.NET Core integration tests, Vitest and React Testing Library, Playwright, Docker, and GitHub Actions.

## Engineering standards

- Follow SOLID principles and separation of concerns.
- Prefer simplicity over unnecessary abstractions.
- Use strict TypeScript and nullable reference types in C#.
- Use dependency injection.
- Use asynchronous I/O and propagate cancellation tokens.
- Define explicit contracts and use meaningful names.
- Use structured logging; never log personal data.
- Add automated tests for business rules and failure scenarios.
- Do not add hardcoded secrets or production book data.
- Avoid unnecessary dependencies.
- Use Conventional Commits.
- Do not suppress warnings simply to pass builds.
- Do not change files unrelated to the current request.
- Do not push to GitHub without approval.
- Implement only the current requested stage.
- Report changes and actual verification results before committing.
- Stop if tests or builds fail.
