namespace Bupa.BookOwners.Application;

public sealed record BookCatalogSnapshot(
    BookCatalog AllBooks,
    BookCatalog HardcoverBooks);
