using Bupa.BookOwners.Domain;

namespace Bupa.BookOwners.Application;

public sealed class BookCatalogService(IBookOwnerClient bookOwnerClient) : IBookCatalogService
{
    private static readonly StringComparer TitleComparer = StringComparer.OrdinalIgnoreCase;

    public async Task<BookCatalog> GetCatalogAsync(
        bool hardcoverOnly,
        CancellationToken cancellationToken)
    {
        var owners = await GetOwnersAsync(cancellationToken);

        return CreateCatalog(owners, hardcoverOnly);
    }

    public async Task<BookCatalogSnapshot> GetCatalogSnapshotAsync(
        CancellationToken cancellationToken)
    {
        var owners = await GetOwnersAsync(cancellationToken);

        return new BookCatalogSnapshot(
            CreateCatalog(owners, hardcoverOnly: false),
            CreateCatalog(owners, hardcoverOnly: true));
    }

    private async Task<IReadOnlyList<BookOwner>> GetOwnersAsync(CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(bookOwnerClient);
        return await bookOwnerClient.GetBookOwnersAsync(cancellationToken);
    }

    private static BookCatalog CreateCatalog(
        IReadOnlyList<BookOwner> owners,
        bool hardcoverOnly) =>
        new(
            GetSortedTitles(owners, AgeCategory.Adult, hardcoverOnly),
            GetSortedTitles(owners, AgeCategory.Child, hardcoverOnly));

    private static IReadOnlyList<string> GetSortedTitles(
        IEnumerable<BookOwner> owners,
        AgeCategory category,
        bool hardcoverOnly)
    {
        var titles = owners
            .Where(owner => GetAgeCategory(owner.Age) == category)
            .SelectMany(owner => owner.Books)
            .Where(book => !hardcoverOnly || string.Equals(
                book.Type,
                "Hardcover",
                StringComparison.OrdinalIgnoreCase))
            .Select(book => book.Name)
            .Order(TitleComparer)
            .ToArray();

        return Array.AsReadOnly(titles);
    }

    private static AgeCategory GetAgeCategory(int age) =>
        age >= 18 ? AgeCategory.Adult : AgeCategory.Child;
}
