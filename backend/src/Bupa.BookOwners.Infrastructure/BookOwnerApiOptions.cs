using System.ComponentModel.DataAnnotations;

namespace Bupa.BookOwners.Infrastructure;

public sealed class BookOwnerApiOptions : IValidatableObject
{
    public const string SectionName = "BookOwnerApi";

    [Required]
    public string BaseUrl { get; init; } = string.Empty;

    [Required]
    public string EndpointPath { get; init; } = string.Empty;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!Uri.TryCreate(BaseUrl, UriKind.Absolute, out var baseUri) ||
            (baseUri.Scheme != Uri.UriSchemeHttp && baseUri.Scheme != Uri.UriSchemeHttps) ||
            !string.IsNullOrEmpty(baseUri.Query) ||
            !string.IsNullOrEmpty(baseUri.Fragment))
        {
            yield return new ValidationResult(
                "BaseUrl must be an absolute HTTP or HTTPS URL without a query or fragment.",
                [nameof(BaseUrl)]);
        }

        if (string.IsNullOrWhiteSpace(EndpointPath) ||
            !Uri.TryCreate(EndpointPath, UriKind.Relative, out _) ||
            EndpointPath.Contains('?') ||
            EndpointPath.Contains('#'))
        {
            yield return new ValidationResult(
                "EndpointPath must be a non-empty relative path without a query or fragment.",
                [nameof(EndpointPath)]);
        }
    }
}
