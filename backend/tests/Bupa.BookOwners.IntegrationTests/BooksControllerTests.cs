using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Bupa.BookOwners.Api.Controllers;
using Bupa.BookOwners.Application;
using Bupa.BookOwners.Domain;
using Bupa.BookOwners.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Bupa.BookOwners.IntegrationTests;

public sealed class BooksControllerTests
{
    [Fact]
    public async Task GetBooks_ReturnsAllSortedTitlesWhenHardcoverOnlyIsOmitted()
    {
        using var factory = CreateFactory(
            Owner(18, Book("Zulu", "Paperback"), Book("Bravo", "Hardcover")),
            Owner(17, Book("Delta", "Ebook"), Book("Alpha", "Hardcover")));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var catalog = await response.Content.ReadFromJsonAsync<BookCatalogResponse>();
        Assert.NotNull(catalog);
        Assert.Equal(["Bravo", "Zulu"], catalog.Adults);
        Assert.Equal(["Alpha", "Delta"], catalog.Children);
    }

    [Fact]
    public async Task GetBooks_FiltersForHardcoverWhenRequested()
    {
        using var factory = CreateFactory(
            Owner(18, Book("Paperback title", "Paperback"), Book("Hardcover title", "Hardcover")),
            Owner(17, Book("Ebook title", "Ebook"), Book("Child hardcover", "Hardcover")));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books?hardcoverOnly=true");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var catalog = await response.Content.ReadFromJsonAsync<BookCatalogResponse>();
        Assert.NotNull(catalog);
        Assert.Equal(["Hardcover title"], catalog.Adults);
        Assert.Equal(["Child hardcover"], catalog.Children);
    }

    [Fact]
    public async Task GetBooks_ReturnsBadRequestProblemDetailsForInvalidQueryValue()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books?hardcoverOnly=not-a-boolean");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status400BadRequest, problem.Status);
    }

    [Fact]
    public async Task GetBooks_ReturnsEmptyArraysWhenUpstreamHasNoOwners()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var catalog = await response.Content.ReadFromJsonAsync<BookCatalogResponse>();
        Assert.NotNull(catalog);
        Assert.Empty(catalog.Adults);
        Assert.Empty(catalog.Children);
    }

    [Fact]
    public async Task GetCatalogue_ReturnsBothViewsFromOneUpstreamRead()
    {
        var owners = new[]
        {
            Owner(18, Book("Shared", "Hardcover"), Book("Shared", "Paperback")),
            Owner(17, Book("Child title", "Ebook"))
        };
        var fakeClient = new FakeBookOwnerClient(
            _ => Task.FromResult<IReadOnlyList<BookOwner>>(owners));
        using var factory = new TestApiFactory(fakeClient);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books/catalogue");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<BookCatalogSnapshotResponse>();
        Assert.NotNull(snapshot);
        Assert.Equal(["Shared", "Shared"], snapshot.AllBooks.Adults);
        Assert.Equal(["Child title"], snapshot.AllBooks.Children);
        Assert.Equal(["Shared"], snapshot.HardcoverBooks.Adults);
        Assert.Empty(snapshot.HardcoverBooks.Children);
        Assert.Equal(1, fakeClient.CallCount);
    }

    [Fact]
    public async Task GetCatalogue_ReturnsEmptyGroupsForEmptyUpstreamCollection()
    {
        var fakeClient = new FakeBookOwnerClient(
            _ => Task.FromResult<IReadOnlyList<BookOwner>>([]));
        using var factory = new TestApiFactory(fakeClient);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books/catalogue");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<BookCatalogSnapshotResponse>();
        Assert.NotNull(snapshot);
        Assert.Empty(snapshot.AllBooks.Adults);
        Assert.Empty(snapshot.AllBooks.Children);
        Assert.Empty(snapshot.HardcoverBooks.Adults);
        Assert.Empty(snapshot.HardcoverBooks.Children);
        Assert.Equal(1, fakeClient.CallCount);
    }

    [Fact]
    public async Task GetCatalogue_MapsUpstreamFailureToSafeBadGatewayProblemDetails()
    {
        var fakeClient = new FakeBookOwnerClient(
            _ => Task.FromException<IReadOnlyList<BookOwner>>(
                new BookOwnerApiException("Private upstream detail.")));
        using var factory = new TestApiFactory(fakeClient);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books/catalogue");

        Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status502BadGateway, problem.Status);
        Assert.DoesNotContain("Private upstream", problem.Detail, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetCatalogue_MapsUpstreamTimeoutToGatewayTimeoutProblemDetails()
    {
        var fakeClient = new FakeBookOwnerClient(
            _ => Task.FromException<IReadOnlyList<BookOwner>>(new BookOwnerApiTimeoutException()));
        using var factory = new TestApiFactory(fakeClient);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books/catalogue");

        Assert.Equal(HttpStatusCode.GatewayTimeout, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status504GatewayTimeout, problem.Status);
    }

    [Fact]
    public async Task GetBooks_DoesNotEnableCorsForTheDevelopmentOriginByDefault()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/books");
        request.Headers.Add("Origin", "http://localhost:5173");

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task GetBooks_MapsUpstreamFailureToSafeBadGatewayProblemDetails()
    {
        var failure = new BookOwnerApiException(
            "Private upstream body must not be sent to clients.",
            HttpStatusCode.ServiceUnavailable);
        using var factory = CreateFactory(failure);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books");

        Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status502BadGateway, problem.Status);
        Assert.DoesNotContain("Private upstream", problem.Detail, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetBooks_MapsInvalidUpstreamDataToBadGatewayProblemDetails()
    {
        using var factory = CreateFactory(
            new InvalidBookOwnerResponseException("Untrusted upstream detail."));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books");

        Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status502BadGateway, problem.Status);
        Assert.DoesNotContain("Untrusted upstream", problem.Detail, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetBooks_MapsUpstreamTimeoutToGatewayTimeoutProblemDetails()
    {
        using var factory = CreateFactory(new BookOwnerApiTimeoutException());
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/books");

        Assert.Equal(HttpStatusCode.GatewayTimeout, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status504GatewayTimeout, problem.Status);
    }

    [Fact]
    public async Task GetBooks_PropagatesCallerCancellationInsteadOfReturningGatewayTimeout()
    {
        using var requestStarted = new ManualResetEventSlim();
        var fakeClient = new FakeBookOwnerClient(cancellationToken =>
        {
            requestStarted.Set();
            return WaitForCancellation(cancellationToken);
        });
        using var factory = new TestApiFactory(fakeClient);
        using var client = factory.CreateClient();
        using var cancellationSource = new CancellationTokenSource();

        var request = client.GetAsync("/api/v1/books", cancellationSource.Token);
        Assert.True(requestStarted.Wait(TimeSpan.FromSeconds(5)));
        cancellationSource.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => request);
    }

    [Fact]
    public async Task Health_ReturnsHealthyStatus()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var health = await response.Content.ReadFromJsonAsync<HealthResponse>();
        Assert.Equal("Healthy", health?.Status);
    }

    [Fact]
    public async Task DevelopmentEnvironment_ExposesOpenApiAndSwaggerUi()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var openApiResponse = await client.GetAsync("/openapi/v1.json");
        var swaggerUiResponse = await client.GetAsync("/swagger");

        Assert.Equal(HttpStatusCode.OK, openApiResponse.StatusCode);
        Assert.Equal(HttpStatusCode.OK, swaggerUiResponse.StatusCode);
        using var openApi = JsonDocument.Parse(await openApiResponse.Content.ReadAsStringAsync());
        Assert.True(openApi.RootElement
            .GetProperty("paths")
            .TryGetProperty("/api/v1/books/catalogue", out _));
        var serverUrl = openApi.RootElement
            .GetProperty("servers")[0]
            .GetProperty("url")
            .GetString();
        Assert.False(serverUrl!.EndsWith('/'));
    }

    private static TestApiFactory CreateFactory(params BookOwner[] owners) =>
        new(new FakeBookOwnerClient(_ => Task.FromResult<IReadOnlyList<BookOwner>>(owners)));

    private static TestApiFactory CreateFactory(Exception exception) =>
        new(new FakeBookOwnerClient(_ => Task.FromException<IReadOnlyList<BookOwner>>(exception)));

    private static BookOwner Owner(int age, params Book[] books) =>
        new($"Test owner {age}", age, books);

    private static Book Book(string name, string type) => new(name, type);

    private static async Task<IReadOnlyList<BookOwner>> WaitForCancellation(
        CancellationToken cancellationToken)
    {
        await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
        return [];
    }

    private sealed class TestApiFactory(IBookOwnerClient fakeClient) : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IBookOwnerClient>();
                services.AddSingleton(fakeClient);
            });
        }
    }

    private sealed class FakeBookOwnerClient(
        Func<CancellationToken, Task<IReadOnlyList<BookOwner>>> getOwnersAsync)
        : IBookOwnerClient
    {
        public int CallCount { get; private set; }

        public Task<IReadOnlyList<BookOwner>> GetBookOwnersAsync(CancellationToken cancellationToken) =>
            InvokeAsync(cancellationToken);

        private Task<IReadOnlyList<BookOwner>> InvokeAsync(CancellationToken cancellationToken)
        {
            CallCount++;
            return getOwnersAsync(cancellationToken);
        }
    }
}
