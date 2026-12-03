import styles from './BooksPage.module.css'

interface BookFiltersProps {
  readonly hardcoverOnly: boolean
  readonly onSelect: (hardcoverOnly: boolean) => void
}

export function BookFilters({ hardcoverOnly, onSelect }: BookFiltersProps) {
  return (
    <div aria-label="Book filters" className={styles.filters} role="group">
      <button
        aria-pressed={!hardcoverOnly}
        className={styles.filterButton}
        onClick={() => onSelect(false)}
        type="button"
      >
        Get Books
        {!hardcoverOnly && (
          <span aria-hidden="true" className={styles.selectedIndicator}>
            ✓
          </span>
        )}
      </button>
      <button
        aria-pressed={hardcoverOnly}
        className={styles.filterButton}
        onClick={() => onSelect(true)}
        type="button"
      >
        Hardcover only
        {hardcoverOnly && (
          <span aria-hidden="true" className={styles.selectedIndicator}>
            ✓
          </span>
        )}
      </button>
    </div>
  )
}
