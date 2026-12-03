using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Bupa.BookOwners.Application;
using Bupa.BookOwners.Domain;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly.Timeout;

namespace Bupa.BookOwners.Infrastructure;

public sealed class BookOwnerClient(
    HttpClient httpClient,
    IOptions<BookOwnerApiOptions> options,
    ILogger<BookOwnerClient> logger) : IBookOwnerClient
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<BookOwner>> GetBookOwnersAsync(CancellationToken cancellationToken)
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            using var response = await httpClient.GetAsync(
                options.Value.EndpointPath,
                HttpCompletionOption.ResponseHeadersRead,
                cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "Bupa book owners request failed with status {StatusCode} after {DurationMilliseconds} ms.",
                    (int)response.StatusCode,
                    stopwatch.ElapsedMilliseconds);
                throw new BookOwnerApiException(
                    "The book owners service returned an unsuccessful response.",
                    response.StatusCode);
            }

            var responseOwners = await response.Content.ReadFromJsonAsync<List<BookOwnerDto?>>(
                JsonOptions,
                cancellationToken);

            if (responseOwners is null)
            {
                throw new InvalidBookOwnerResponseException(
                    "The book owners service returned an invalid response.");
            }

            var owners = responseOwners.Select(MapOwner).ToArray();

            logger.LogInformation(
                "Retrieved {OwnerCount} book owners from Bupa in {DurationMilliseconds} ms.",
                owners.Length,
                stopwatch.ElapsedMilliseconds);

            return Array.AsReadOnly(owners);
        }
        catch (JsonException exception)
        {
            logger.LogWarning(
                "Bupa book owners response contained invalid JSON after {DurationMilliseconds} ms.",
                stopwatch.ElapsedMilliseconds);
            throw new InvalidBookOwnerResponseException(
                "The book owners service returned invalid JSON.",
                exception);
        }
        catch (InvalidBookOwnerResponseException)
        {
            logger.LogWarning(
                "Bupa book owners response contained invalid data after {DurationMilliseconds} ms.",
                stopwatch.ElapsedMilliseconds);
            throw;
        }
        catch (TimeoutRejectedException exception)
        {
            logger.LogWarning(
                "Bupa book owners request timed out after {DurationMilliseconds} ms.",
                stopwatch.ElapsedMilliseconds);
            throw new BookOwnerApiTimeoutException(exception);
        }
        catch (HttpRequestException exception)
        {
            logger.LogError(
                "Bupa book owners request failed after {DurationMilliseconds} ms.",
                stopwatch.ElapsedMilliseconds);
            throw new BookOwnerApiException(
                "The book owners service could not be reached.",
                innerException: exception);
        }
        catch (OperationCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(
                "Bupa book owners request timed out after {DurationMilliseconds} ms.",
                stopwatch.ElapsedMilliseconds);
            throw new BookOwnerApiTimeoutException(exception);
        }
    }

    private static BookOwner MapOwner(BookOwnerDto? owner)
    {
        if (owner is null ||
            string.IsNullOrWhiteSpace(owner.Name) ||
            owner.Age is null ||
            owner.Age < 0 ||
            owner.Books is null)
        {
            throw new InvalidBookOwnerResponseException(
                "The book owners service returned an owner with missing or invalid required fields.");
        }

        var books = owner.Books.Select(MapBook).ToArray();
        return new BookOwner(owner.Name, owner.Age.Value, books);
    }

    private static Book MapBook(BookDto? book)
    {
        if (book is null ||
            string.IsNullOrWhiteSpace(book.Name) ||
            string.IsNullOrWhiteSpace(book.Type))
        {
            throw new InvalidBookOwnerResponseException(
                "The book owners service returned a book with missing or invalid required fields.");
        }

        return new Book(book.Name, book.Type);
    }

    private sealed class BookOwnerDto
    {
        [JsonPropertyName("name")]
        public string? Name { get; init; }

        [JsonPropertyName("age")]
        public int? Age { get; init; }

        [JsonPropertyName("books")]
        public List<BookDto?>? Books { get; init; }
    }

    private sealed class BookDto
    {
        [JsonPropertyName("name")]
        public string? Name { get; init; }

        [JsonPropertyName("type")]
        public string? Type { get; init; }
    }
}
