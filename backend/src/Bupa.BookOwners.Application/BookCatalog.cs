namespace Bupa.BookOwners.Application;

public sealed record BookCatalog(
    IReadOnlyList<string> Adults,
    IReadOnlyList<string> Children);
