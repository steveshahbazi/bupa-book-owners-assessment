import styles from './App.module.css'
import { useBooks } from './hooks/useBooks'

function App() {
  const { hardcoverOnly, catalogue, isLoading, error, setHardcoverOnly, retry, refresh } =
    useBooks()

  const groups = catalogue
    ? [
        { key: 'adults', label: 'Adults', titles: catalogue.adults },
        { key: 'children', label: 'Children', titles: catalogue.children },
      ]
    : []

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Bupa Australia Coding Challenge</p>
        <h1>Book owners</h1>
        <p className={styles.description}>Explore books grouped by their owners&apos; age.</p>
      </header>

      <div className={styles.actions} role="group" aria-label="Book display options">
        <button
          aria-pressed={!hardcoverOnly}
          className={!hardcoverOnly ? styles.selected : undefined}
          onClick={() => setHardcoverOnly(false)}
          type="button"
        >
          Get Books
        </button>
        <button
          aria-pressed={hardcoverOnly}
          className={hardcoverOnly ? styles.selected : undefined}
          onClick={() => setHardcoverOnly(true)}
          type="button"
        >
          Hardcover only
        </button>
        <button disabled={isLoading} onClick={refresh} type="button">
          Refresh
        </button>
      </div>

      {isLoading && (
        <p className={styles.status} role="status">
          Loading {hardcoverOnly ? 'hardcover ' : ''}books...
        </p>
      )}

      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button onClick={retry} type="button">
            Retry
          </button>
        </div>
      )}

      {catalogue && (
        <section aria-busy={isLoading} aria-label="Book catalogue" className={styles.catalogue}>
          {groups.map(({ key, label, titles }) => (
            <section aria-labelledby={`${key}-heading`} className={styles.group} key={key}>
              <h2 id={`${key}-heading`}>
                {label} <span>({titles.length})</span>
              </h2>
              <ul className={styles.bookList}>
                {titles.length > 0 ? (
                  titles.map((title, index) => <li key={`${title}-${index}`}>{title}</li>)
                ) : (
                  <li className={styles.empty}>No books in this group.</li>
                )}
              </ul>
            </section>
          ))}
        </section>
      )}
    </main>
  )
}

export default App
