namespace Bupa.BookOwners.Domain;

public sealed record Book
{
    public Book(string name, string type)
    {
        ArgumentNullException.ThrowIfNull(name);
        ArgumentNullException.ThrowIfNull(type);

        Name = name;
        Type = type;
    }

    public string Name { get; }

    public string Type { get; }
}
