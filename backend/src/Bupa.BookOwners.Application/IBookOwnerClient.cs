using Bupa.BookOwners.Domain;

namespace Bupa.BookOwners.Application;

public interface IBookOwnerClient
{
    Task<IReadOnlyList<BookOwner>> GetBookOwnersAsync(CancellationToken cancellationToken);
}
