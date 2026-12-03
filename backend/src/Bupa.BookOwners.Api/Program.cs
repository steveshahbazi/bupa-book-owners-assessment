using Bupa.BookOwners.Api.Middleware;
using Bupa.BookOwners.Application;
using Bupa.BookOwners.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var problemDetailsFactory = context.HttpContext.RequestServices
                .GetRequiredService<ProblemDetailsFactory>();
            var problemDetails = problemDetailsFactory.CreateValidationProblemDetails(
                context.HttpContext,
                context.ModelState);

            return new JsonResult(problemDetails)
            {
                StatusCode = StatusCodes.Status400BadRequest,
                ContentType = "application/problem+json"
            };
        };
    });
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddScoped<IBookCatalogService, BookCatalogService>();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi(options =>
{
    options.AddDocumentTransformer((document, _, _) =>
    {
        if (document.Servers is not null)
        {
            foreach (var server in document.Servers)
            {
                if (!string.IsNullOrEmpty(server.Url))
                {
                    server.Url = server.Url.TrimEnd('/');
                }
            }
        }

        return Task.CompletedTask;
    });
});

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
if (allowedOrigins.Length > 0)
{
    builder.Services.AddCors(options =>
        options.AddDefaultPolicy(policy =>
            policy.WithOrigins(allowedOrigins)
                .AllowAnyHeader()
                .AllowAnyMethod()));
}

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (allowedOrigins.Length > 0)
{
    app.UseCors();
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference("/swagger");
}

app.MapControllers();
app.Run();

/// <summary>Entry point for the Bupa Book Owners API.</summary>
public partial class Program
{
}
