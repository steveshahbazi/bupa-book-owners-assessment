import { BookFilters } from './components/BookFilters'
import { BookGroup } from './components/BookGroup'
import { ErrorState } from './components/ErrorState'
import { Header } from './components/Header'
import { LoadingState } from './components/LoadingState'
import styles from './components/BooksPage.module.css'
import { useBooks } from './hooks/useBooks'

function App() {
  const {
    hardcoverOnly,
    catalogue,
    isLoading,
    error,
    setHardcoverOnly,
    refresh,
    searchTerm,
    setSearchTerm,
  } = useBooks()
  const isRefreshing = isLoading && catalogue !== null

  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.content}>
        <div aria-busy={isLoading} className={styles.results}>
          {isLoading && !catalogue && <LoadingState hardcoverOnly={hardcoverOnly} />}
          {isRefreshing && (
            <p aria-live="polite" className={styles.refreshingState} role="status">
              Refreshing books...
            </p>
          )}
          {error && (
            <ErrorState
              actionLabel={catalogue ? 'Refresh' : 'Retry'}
              message={
                catalogue
                  ? 'Unable to refresh books. Showing previously loaded results. Please try again.'
                  : error
              }
              onRetry={refresh}
            />
          )}
          {catalogue && (
            <div className={styles.groups}>
              <BookGroup
                books={catalogue.adults}
                hardcoverOnly={hardcoverOnly}
                ownerGroup="Adults"
                searchTerm={searchTerm}
              />
              <BookGroup
                books={catalogue.children}
                hardcoverOnly={hardcoverOnly}
                ownerGroup="Children"
                searchTerm={searchTerm}
              />
            </div>
          )}
        </div>
        <BookFilters hardcoverOnly={hardcoverOnly} onSelect={setHardcoverOnly} />
        <div className={styles.search}>
          <label htmlFor="book-search">Search book titles</label>
          <input
            className={styles.searchInput}
            id="book-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.currentTarget.value)}
            placeholder="Enter a title"
          />
        </div>
        {catalogue && (
          <div className={styles.refreshActions}>
            <button
              className={styles.filterButton}
              disabled={isLoading}
              onClick={refresh}
              type="button"
            >
              Refresh books
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
