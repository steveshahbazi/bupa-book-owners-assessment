export interface BookCatalog {
  readonly adults: readonly string[]
  readonly children: readonly string[]
}

export interface BookCatalogSnapshot {
  readonly allBooks: BookCatalog
  readonly hardcoverBooks: BookCatalog
}
