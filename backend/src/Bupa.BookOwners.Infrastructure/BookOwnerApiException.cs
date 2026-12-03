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

public sealed class BookOwnerApiTimeoutException : BookOwnerApiException
{
    public BookOwnerApiTimeoutException(Exception? innerException = null)
        : base("The book owners service request timed out.", innerException: innerException)
    {
    }
}

public sealed class InvalidBookOwnerResponseException : BookOwnerApiException
{
    public InvalidBookOwnerResponseException(string message, Exception? innerException = null)
        : base(message, innerException: innerException)
    {
    }
}
