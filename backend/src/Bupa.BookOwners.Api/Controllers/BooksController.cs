using Bupa.BookOwners.Application;
using Microsoft.AspNetCore.Mvc;

namespace Bupa.BookOwners.Api.Controllers;

/// <summary>Provides book catalog operations.</summary>
[ApiController]
[Route("api/v1/books")]
[Produces("application/json")]
public sealed class BooksController(
    IBookCatalogService bookCatalogService,
    ILogger<BooksController> logger) : ControllerBase
{
    /// <summary>Gets book titles grouped by owner age.</summary>
    /// <param name="hardcoverOnly">Whether to include only hardcover books.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>Book titles grouped into adults and children.</returns>
    [HttpGet]
    [EndpointSummary("Get books grouped by owner age")]
    [EndpointDescription("Returns sorted book titles from adult and child owners, optionally limited to hardcovers.")]
    [ProducesResponseType(typeof(BookCatalogResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status504GatewayTimeout)]
    public async Task<ActionResult<BookCatalogResponse>> GetBooks(
        [FromQuery] bool hardcoverOnly = false,
        CancellationToken cancellationToken = default)
    {
        var catalog = await bookCatalogService.GetCatalogAsync(hardcoverOnly, cancellationToken);
        var response = new BookCatalogResponse(catalog.Adults, catalog.Children);

        logger.LogInformation(
            "Served book catalog with {AdultBookCount} adult and {ChildBookCount} child titles; hardcover-only: {HardcoverOnly}.",
            response.Adults.Count,
            response.Children.Count,
            hardcoverOnly);

        return Ok(response);
    }
}

/// <summary>Contains book titles grouped by owner age.</summary>
/// <param name="Adults">Book titles belonging to adult owners.</param>
/// <param name="Children">Book titles belonging to child owners.</param>
public sealed record BookCatalogResponse(
    IReadOnlyList<string> Adults,
    IReadOnlyList<string> Children);
