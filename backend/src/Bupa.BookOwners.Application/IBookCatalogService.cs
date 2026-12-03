namespace Bupa.BookOwners.Application;

public interface IBookCatalogService
{
    Task<BookCatalog> GetCatalogAsync(bool hardcoverOnly, CancellationToken cancellationToken);
}
