using Microsoft.AspNetCore.Mvc;

namespace Bupa.BookOwners.Api.Controllers;

/// <summary>Provides service health information.</summary>
[ApiController]
[Route("health")]
[Produces("application/json")]
public sealed class HealthController : ControllerBase
{
    /// <summary>Gets the API liveness status.</summary>
    /// <returns>The current liveness status.</returns>
    [HttpGet]
    [EndpointSummary("Get API health")]
    [ProducesResponseType(typeof(HealthResponse), StatusCodes.Status200OK)]
    public ActionResult<HealthResponse> GetHealth() => Ok(new HealthResponse("Healthy"));
}

/// <summary>Represents the API liveness status.</summary>
/// <param name="Status">The current health status.</param>
public sealed record HealthResponse(string Status);
