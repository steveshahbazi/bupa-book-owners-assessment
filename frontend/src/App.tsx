import { BookFilters } from './components/BookFilters'
import { BookGroup } from './components/BookGroup'
import { ErrorState } from './components/ErrorState'
import { Header } from './components/Header'
import { LoadingState } from './components/LoadingState'
import styles from './components/BooksPage.module.css'
import { useBooks } from './hooks/useBooks'

function App() {
  const { hardcoverOnly, catalogue, isLoading, error, setHardcoverOnly, retry } = useBooks()

  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.content}>
        <div aria-busy={isLoading} className={styles.results}>
          {isLoading && <LoadingState hardcoverOnly={hardcoverOnly} />}
          {error && <ErrorState message={error} onRetry={retry} />}
          {catalogue && (
            <div className={styles.groups}>
              <BookGroup
                books={catalogue.adults}
                hardcoverOnly={hardcoverOnly}
                ownerGroup="Adults"
              />
              <BookGroup
                books={catalogue.children}
                hardcoverOnly={hardcoverOnly}
                ownerGroup="Children"
              />
            </div>
          )}
        </div>
        <BookFilters hardcoverOnly={hardcoverOnly} onSelect={setHardcoverOnly} />
      </main>
    </div>
  )
}

export default App
