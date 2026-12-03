using Bupa.BookOwners.Infrastructure;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Bupa.BookOwners.Api.Middleware;

internal sealed class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        if (exception is OperationCanceledException && httpContext.RequestAborted.IsCancellationRequested)
        {
            logger.LogDebug("API request cancelled by the caller.");
            return true;
        }

        var (statusCode, title, detail, failureKind) = exception switch
        {
            BookOwnerApiTimeoutException => (
                StatusCodes.Status504GatewayTimeout,
                "Gateway Timeout",
                "The upstream book service did not respond in time.",
                "UpstreamTimeout"),
            BookOwnerApiException => (
                StatusCodes.Status502BadGateway,
                "Bad Gateway",
                "The upstream book service returned an invalid response or could not be reached.",
                "UpstreamFailure"),
            _ => (0, string.Empty, string.Empty, string.Empty)
        };

        if (statusCode == 0)
        {
            return false;
        }

        logger.LogWarning(
            "Mapped {FailureKind} to HTTP {StatusCode} for trace {TraceId}.",
            failureKind,
            statusCode,
            httpContext.TraceIdentifier);

        httpContext.Response.StatusCode = statusCode;
        httpContext.Response.ContentType = "application/problem+json";

        await httpContext.Response.WriteAsJsonAsync(
            new ProblemDetails
            {
                Status = statusCode,
                Title = title,
                Detail = detail,
                Instance = httpContext.Request.Path
            },
            cancellationToken);

        return true;
    }
}
