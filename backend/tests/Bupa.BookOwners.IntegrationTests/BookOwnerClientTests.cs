using System.Net;
using System.Text;
using Bupa.BookOwners.Application;
using Bupa.BookOwners.Domain;
using Bupa.BookOwners.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Bupa.BookOwners.IntegrationTests;

public sealed class BookOwnerClientTests
{
    [Fact]
    public async Task GetBookOwnersAsync_MapsOwnerAndBooksFromJson()
    {
        const string json = """
            [
              {
                "name": "Test Owner",
                "age": 23,
                "books": [
                  { "name": "Sample Novel", "type": "Hardcover" }
                ]
              }
            ]
            """;
        var client = CreateClient((request, _) =>
        {
            Assert.Equal(HttpMethod.Get, request.Method);
            Assert.Equal("/api/v1/bookowners", request.RequestUri!.AbsolutePath);
            return Task.FromResult(JsonResponse(json));
        });

        var owners = await client.GetBookOwnersAsync(CancellationToken.None);

        var owner = Assert.Single(owners);
        Assert.Equal("Test Owner", owner.Name);
        Assert.Equal(23, owner.Age);
        var book = Assert.Single(owner.Books);
        Assert.Equal("Sample Novel", book.Name);
        Assert.Equal("Hardcover", book.Type);
    }

    [Fact]
    public async Task GetBookOwnersAsync_AcceptsAnEmptyOwnerArray()
    {
        var client = CreateClient((_, _) => Task.FromResult(JsonResponse("[]")));

        var owners = await client.GetBookOwnersAsync(CancellationToken.None);

        Assert.Empty(owners);
    }

    [Fact]
    public async Task GetBookOwnersAsync_AcceptsOwnersWithAnEmptyBookArray()
    {
        var client = CreateClient((_, _) =>
            Task.FromResult(JsonResponse("""[{"name":"Test Owner","age":23,"books":[]}]""")));

        var owners = await client.GetBookOwnersAsync(CancellationToken.None);

        Assert.Empty(Assert.Single(owners).Books);
    }

    [Fact]
    public async Task GetBookOwnersAsync_RejectsInvalidJson()
    {
        var client = CreateClient((_, _) => Task.FromResult(JsonResponse("[{")));

        await Assert.ThrowsAsync<InvalidBookOwnerResponseException>(
            () => client.GetBookOwnersAsync(CancellationToken.None));
    }

    [Theory]
    [InlineData("[null]")]
    [InlineData("""[{"age":23,"books":[]}]""")]
    [InlineData("""[{"name":"Test Owner","books":[]}]""")]
    [InlineData("""[{"name":"Test Owner","age":-1,"books":[]}]""")]
    [InlineData("""[{"name":"Test Owner","age":23}]""")]
    [InlineData("""[{"name":"Test Owner","age":23,"books":[{"type":"Hardcover"}]}]""")]
    [InlineData("""[{"name":"Test Owner","age":23,"books":[{"name":"Sample Novel"}]}]""")]
    [InlineData("""[{"name":"Test Owner","age":23,"books":[null]}]""")]
    public async Task GetBookOwnersAsync_RejectsMissingOrInvalidRequiredData(string json)
    {
        var client = CreateClient((_, _) => Task.FromResult(JsonResponse(json)));

        await Assert.ThrowsAsync<InvalidBookOwnerResponseException>(
            () => client.GetBookOwnersAsync(CancellationToken.None));
    }

    [Theory]
    [InlineData(HttpStatusCode.BadRequest)]
    [InlineData(HttpStatusCode.InternalServerError)]
    public async Task GetBookOwnersAsync_ThrowsSafeExceptionForHttpFailures(HttpStatusCode statusCode)
    {
        const string upstreamBody = "Private upstream response data";
        var client = CreateClient((_, _) => Task.FromResult(
            new HttpResponseMessage(statusCode)
            {
                Content = new StringContent(upstreamBody)
            }));

        var exception = await Assert.ThrowsAsync<BookOwnerApiException>(
            () => client.GetBookOwnersAsync(CancellationToken.None));

        Assert.Equal(statusCode, exception.StatusCode);
        Assert.DoesNotContain(upstreamBody, exception.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetBookOwnersAsync_PropagatesCallerCancellation()
    {
        using var cancellationSource = new CancellationTokenSource();
        var requestStarted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var client = CreateClient((_, cancellationToken) =>
        {
            requestStarted.SetResult();
            return WaitForCancellation(cancellationToken);
        });

        var request = client.GetBookOwnersAsync(cancellationSource.Token);
        await requestStarted.Task;
        cancellationSource.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => request);
    }

    private static BookOwnerClient CreateClient(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> sendAsync)
    {
        var httpClient = new HttpClient(new FakeHttpMessageHandler(sendAsync))
        {
            BaseAddress = new Uri("https://digitalcodingtest.bupa.com.au/"),
            Timeout = Timeout.InfiniteTimeSpan
        };
        var options = Options.Create(new BookOwnerApiOptions
        {
            BaseUrl = "https://digitalcodingtest.bupa.com.au/",
            EndpointPath = "/api/v1/bookowners"
        });

        return new BookOwnerClient(
            httpClient,
            options,
            NullLogger<BookOwnerClient>.Instance);
    }

    private static HttpResponseMessage JsonResponse(string json) =>
        new(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json")
        };

    private static async Task<HttpResponseMessage> WaitForCancellation(CancellationToken cancellationToken)
    {
        await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
        return new HttpResponseMessage(HttpStatusCode.OK);
    }

    private sealed class FakeHttpMessageHandler(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> sendAsync)
        : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken) =>
            sendAsync(request, cancellationToken);
    }
}
