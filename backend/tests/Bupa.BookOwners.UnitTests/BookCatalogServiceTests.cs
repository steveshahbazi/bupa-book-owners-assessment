using Bupa.BookOwners.Application;
using Bupa.BookOwners.Domain;

namespace Bupa.BookOwners.UnitTests;

public sealed class BookCatalogServiceTests
{
    [Fact]
    public async Task GetCatalogAsync_GroupsAtAgeBoundaryAndSortsTitlesIgnoringCase()
    {
        var owners = new[]
        {
            Owner(18, Book("zebra", "Paperback"), Book("Alpha", "Hardcover")),
            Owner(17, Book("beta", "Digital"), Book("ALPHA", "Hardcover")),
            Owner(0, Book("aardvark", "Other")),
            Owner(65, Book("alpha", "Hardcover"))
        };
        var service = CreateService(owners);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(["Alpha", "alpha", "zebra"], catalog.Adults);
        Assert.Equal(["aardvark", "ALPHA", "beta"], catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_HardcoverOnlyMatchesTypeIgnoringCase()
    {
        var owners = new[]
        {
            Owner(18,
                Book("Paperback book", "Paperback"),
                Book("Uppercase", "HARDCOVER"),
                Book("Mixed case", "HardCover")),
            Owner(17, Book("Digital book", "Digital"), Book("Hardcover child", "Hardcover"))
        };
        var service = CreateService(owners);

        var catalog = await service.GetCatalogAsync(true, CancellationToken.None);

        Assert.Equal(["Mixed case", "Uppercase"], catalog.Adults);
        Assert.Equal(["Hardcover child"], catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_PreservesDuplicateEntriesAndDoesNotMutateSource()
    {
        var sourceBooks = new[] { Book("Second", "Paperback"), Book("First", "Digital"), Book("First", "Hardcover") };
        var owner = new BookOwner("Owner", 18, sourceBooks);
        var owners = new[] { owner };
        var service = CreateService(owners);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(["First", "First", "Second"], catalog.Adults);
        Assert.Equal(sourceBooks, owner.Books);
        Assert.Equal([owner], owners);
    }

    [Fact]
    public async Task GetCatalogAsync_ReturnsEmptyGroupsWhenThereAreNoOwners()
    {
        var service = CreateService([]);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Empty(catalog.Adults);
        Assert.Empty(catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_PropagatesCancellationTokenToClient()
    {
        using var cancellationSource = new CancellationTokenSource();
        var client = new RecordingBookOwnerClient([]);
        var service = new BookCatalogService(client);

        await service.GetCatalogAsync(false, cancellationSource.Token);

        Assert.Equal(cancellationSource.Token, client.CancellationToken);
    }

    [Fact]
    public void BookOwner_CopiesBooksToProtectItsCollectionFromMutation()
    {
        var sourceBooks = new List<Book> { Book("Original", "Hardcover") };
        var owner = new BookOwner("Owner", 18, sourceBooks);
        sourceBooks.Add(Book("Later", "Paperback"));

        Assert.Single(owner.Books);
        Assert.Equal("Original", owner.Books[0].Name);
    }

    private static BookCatalogService CreateService(IReadOnlyList<BookOwner> owners) =>
        new(new RecordingBookOwnerClient(owners));

    private static BookOwner Owner(int age, params Book[] books) =>
        new($"Owner {age}", age, books);

    private static Book Book(string name, string type) => new(name, type);

    private sealed class RecordingBookOwnerClient(IReadOnlyList<BookOwner> owners) : IBookOwnerClient
    {
        public CancellationToken CancellationToken { get; private set; }

        public Task<IReadOnlyList<BookOwner>> GetBookOwnersAsync(CancellationToken cancellationToken)
        {
            CancellationToken = cancellationToken;
            return Task.FromResult(owners);
        }
    }
}
