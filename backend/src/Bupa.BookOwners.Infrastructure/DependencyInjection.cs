using Bupa.BookOwners.Application;
using System.ComponentModel.DataAnnotations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Options;

namespace Bupa.BookOwners.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services
            .AddOptions<BookOwnerApiOptions>()
            .Bind(configuration.GetSection(BookOwnerApiOptions.SectionName))
            .Validate(
                options => Validator.TryValidateObject(
                    options,
                    new ValidationContext(options),
                    new List<ValidationResult>(),
                    validateAllProperties: true),
                "BookOwnerApi configuration is invalid.")
            .ValidateOnStart();

        services.AddHttpClient<IBookOwnerClient, BookOwnerClient>((serviceProvider, client) =>
        {
            var options = serviceProvider
                .GetRequiredService<IOptions<BookOwnerApiOptions>>()
                .Value;
            client.BaseAddress = new Uri(options.BaseUrl, UriKind.Absolute);
            client.Timeout = Timeout.InfiniteTimeSpan;
        })
        .AddStandardResilienceHandler(options =>
        {
            options.Retry.MaxRetryAttempts = 2;
            options.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(15);
            options.AttemptTimeout.Timeout = TimeSpan.FromSeconds(5);
        });

        return services;
    }
}
