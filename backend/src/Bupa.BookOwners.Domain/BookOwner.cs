using System.Collections.ObjectModel;

namespace Bupa.BookOwners.Domain;

public sealed record BookOwner
{
    public BookOwner(string name, int age, IEnumerable<Book> books)
    {
        ArgumentNullException.ThrowIfNull(name);
        ArgumentNullException.ThrowIfNull(books);

        if (age < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(age), "Age cannot be negative.");
        }

        Name = name;
        Age = age;
        Books = new ReadOnlyCollection<Book>(books.ToList());
    }

    public string Name { get; }

    public int Age { get; }

    public IReadOnlyList<Book> Books { get; }
}
