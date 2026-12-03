using Bupa.BookOwners.Application;
using Bupa.BookOwners.Domain;

namespace Bupa.BookOwners.UnitTests;

public sealed class BookCatalogServiceTests
{
    [Theory]
    [InlineData(0, true)]
    [InlineData(17, true)]
    [InlineData(18, false)]
    public async Task GetCatalogAsync_ClassifiesOwnersAtAgeBoundaries(int age, bool isChild)
    {
        var client = CreateClient(Owner(age, Book("Boundary book", "Paperback")));
        var service = new BookCatalogService(client);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(
            isChild ? ["Boundary book"] : Array.Empty<string>(),
            catalog.Children);
        Assert.Equal(
            isChild ? Array.Empty<string>() : ["Boundary book"],
            catalog.Adults);
    }

    [Fact]
    public async Task GetCatalogAsync_FlattensMultipleOwnersAndSortsEachAgeGroupIndependently()
    {
        var client = CreateClient(
            Owner(18, Book("Zebra", "Paperback")),
            Owner(42, Book("Alpha", "Ebook")),
            Owner(17, Book("Delta", "Digital")),
            Owner(0, Book("Bravo", "Other")));
        var service = new BookCatalogService(client);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(["Alpha", "Zebra"], catalog.Adults);
        Assert.Equal(["Bravo", "Delta"], catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_SortsTitlesWithoutConsideringCase()
    {
        var client = CreateClient(Owner(
            18,
            Book("charlie", "Paperback"),
            Book("Bravo", "Ebook"),
            Book("alpha", "Digital")));
        var service = new BookCatalogService(client);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(["alpha", "Bravo", "charlie"], catalog.Adults);
    }

    [Theory]
    [InlineData("Hardcover")]
    [InlineData("HARDCOVER")]
    [InlineData("hArDcOvEr")]
    public async Task GetCatalogAsync_IncludesHardcoverTypesRegardlessOfCase(string type)
    {
        var client = CreateClient(Owner(18, Book("Included", type)));
        var service = new BookCatalogService(client);

        var catalog = await service.GetCatalogAsync(true, CancellationToken.None);

        Assert.Equal(["Included"], catalog.Adults);
    }

    [Theory]
    [InlineData("Paperback")]
    [InlineData("Ebook")]
    public async Task GetCatalogAsync_ExcludesNonHardcoverTypesWhenFiltering(string type)
    {
        var client = CreateClient(Owner(18, Book("Excluded", type)));
        var service = new BookCatalogService(client);

        var catalog = await service.GetCatalogAsync(true, CancellationToken.None);

        Assert.Empty(catalog.Adults);
        Assert.Empty(catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_PreservesDuplicateTitlesAndSameTitleAcrossGroups()
    {
        var client = CreateClient(
            Owner(18, Book("Shared", "Hardcover"), Book("Shared", "Paperback")),
            Owner(17, Book("Shared", "Ebook")));
        var service = new BookCatalogService(client);

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(["Shared", "Shared"], catalog.Adults);
        Assert.Equal(["Shared"], catalog.Children);
    }

    [Fact]
    public async Task GetCatalogSnapshotAsync_UsesOneOwnerReadForBothViews()
    {
        var client = CreateClient(
            Owner(18, Book("Shared", "Hardcover"), Book("Shared", "Paperback")),
            Owner(17, Book("Child title", "Ebook")));
        var service = new BookCatalogService(client);

        var snapshot = await service.GetCatalogSnapshotAsync(CancellationToken.None);

        Assert.Equal(1, client.CallCount);
        Assert.Equal(["Shared", "Shared"], snapshot.AllBooks.Adults);
        Assert.Equal(["Child title"], snapshot.AllBooks.Children);
        Assert.Equal(["Shared"], snapshot.HardcoverBooks.Adults);
        Assert.Empty(snapshot.HardcoverBooks.Children);
    }

    [Fact]
    public async Task GetCatalogSnapshotAsync_HardcoverViewsPreserveDuplicateSubsetEntries()
    {
        var service = new BookCatalogService(CreateClient(
            Owner(
                18,
                Book("Repeated", "Hardcover"),
                Book("Repeated", "Hardcover"),
                Book("Repeated", "Paperback"),
                Book("Adult ebook", "Ebook")),
            Owner(17, Book("Child hardcover", "Hardcover"), Book("Child ebook", "Ebook"))));

        var snapshot = await service.GetCatalogSnapshotAsync(CancellationToken.None);

        Assert.Equal(["Adult ebook", "Repeated", "Repeated", "Repeated"], snapshot.AllBooks.Adults);
        Assert.Equal(["Repeated", "Repeated"], snapshot.HardcoverBooks.Adults);
        Assert.Equal(["Child ebook", "Child hardcover"], snapshot.AllBooks.Children);
        Assert.Equal(["Child hardcover"], snapshot.HardcoverBooks.Children);
    }

    [Fact]
    public async Task GetCatalogSnapshotAsync_ReturnsEmptyViewsForEmptyOwnerCollection()
    {
        var service = new BookCatalogService(CreateClient());

        var snapshot = await service.GetCatalogSnapshotAsync(CancellationToken.None);

        Assert.Empty(snapshot.AllBooks.Adults);
        Assert.Empty(snapshot.AllBooks.Children);
        Assert.Empty(snapshot.HardcoverBooks.Adults);
        Assert.Empty(snapshot.HardcoverBooks.Children);
    }

    [Fact]
    public async Task GetCatalogSnapshotAsync_PropagatesCancellationTokenToClient()
    {
        using var cancellationSource = new CancellationTokenSource();
        var client = CreateClient();
        var service = new BookCatalogService(client);

        await service.GetCatalogSnapshotAsync(cancellationSource.Token);

        Assert.Equal(cancellationSource.Token, client.CancellationToken);
    }

    [Fact]
    public async Task GetCatalogAsync_ReturnsEmptyGroupsForEmptyOwnerCollection()
    {
        var service = new BookCatalogService(CreateClient());

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Empty(catalog.Adults);
        Assert.Empty(catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_ReturnsEmptyGroupsWhenOwnersHaveNoBooks()
    {
        var service = new BookCatalogService(
            CreateClient(new BookOwner("Adult", 18, []), new BookOwner("Child", 17, [])));

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Empty(catalog.Adults);
        Assert.Empty(catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_ReturnsEmptyGroupsWhenNoBooksAreHardcover()
    {
        var service = new BookCatalogService(CreateClient(
            Owner(18, Book("Paperback title", "Paperback")),
            Owner(17, Book("Ebook title", "Ebook"))));

        var catalog = await service.GetCatalogAsync(true, CancellationToken.None);

        Assert.Empty(catalog.Adults);
        Assert.Empty(catalog.Children);
    }

    [Fact]
    public async Task GetCatalogAsync_DoesNotMutateSourceOwnersOrBooks()
    {
        var sourceBooks = new List<Book>
        {
            Book("Zebra", "Paperback"),
            Book("Alpha", "Ebook")
        };
        var owner = new BookOwner("Owner", 18, sourceBooks);
        var owners = new List<BookOwner> { owner };
        var service = new BookCatalogService(CreateClient(owners));

        var catalog = await service.GetCatalogAsync(false, CancellationToken.None);

        Assert.Equal(["Alpha", "Zebra"], catalog.Adults);
        Assert.Equal(["Zebra", "Alpha"], sourceBooks.Select(book => book.Name));
        Assert.Equal(sourceBooks, owner.Books);
        Assert.Equal([owner], owners);
    }

    [Fact]
    public async Task GetCatalogAsync_PropagatesCancellationTokenToClient()
    {
        using var cancellationSource = new CancellationTokenSource();
        var client = CreateClient();
        var service = new BookCatalogService(client);

        await service.GetCatalogAsync(false, cancellationSource.Token);

        Assert.Equal(cancellationSource.Token, client.CancellationToken);
    }

    [Fact]
    public async Task GetCatalogAsync_PropagatesClientException()
    {
        var expectedException = new InvalidOperationException("Book owner service unavailable.");
        var service = new BookCatalogService(CreateFailingClient(expectedException));

        var actualException = await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.GetCatalogAsync(false, CancellationToken.None));

        Assert.Same(expectedException, actualException);
    }

    private static BookOwner Owner(int age, params Book[] books) =>
        new($"Owner {age}", age, books);

    private static Book Book(string name, string type) => new(name, type);

    private static FakeBookOwnerClient CreateClient(params BookOwner[] owners) =>
        CreateClient((IReadOnlyList<BookOwner>)owners);

    private static FakeBookOwnerClient CreateClient(IReadOnlyList<BookOwner> owners) =>
        new((_) => Task.FromResult(owners));

    private static FakeBookOwnerClient CreateFailingClient(Exception exception) =>
        new((_) => Task.FromException<IReadOnlyList<BookOwner>>(exception));

    private sealed class FakeBookOwnerClient(
        Func<CancellationToken, Task<IReadOnlyList<BookOwner>>> getBookOwnersAsync)
        : IBookOwnerClient
    {
        public CancellationToken CancellationToken { get; private set; }
        public int CallCount { get; private set; }

        public Task<IReadOnlyList<BookOwner>> GetBookOwnersAsync(CancellationToken cancellationToken)
        {
            CancellationToken = cancellationToken;
            CallCount++;
            return getBookOwnersAsync(cancellationToken);
        }
    }
}
