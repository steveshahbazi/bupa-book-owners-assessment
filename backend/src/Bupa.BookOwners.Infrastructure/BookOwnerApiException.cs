using System.Net;

namespace Bupa.BookOwners.Infrastructure;

public class BookOwnerApiException : Exception
{
    public BookOwnerApiException(string message, HttpStatusCode? statusCode = null, Exception? innerException = null)
        : base(message, innerException)
    {
        StatusCode = statusCode;
    }

    public HttpStatusCode? StatusCode { get; }
}

public sealed class InvalidBookOwnerResponseException : BookOwnerApiException
{
    public InvalidBookOwnerResponseException(string message, Exception? innerException = null)
        : base(message, innerException: innerException)
    {
    }
}
