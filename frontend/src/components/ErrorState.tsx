import styles from './BooksPage.module.css'

interface ErrorStateProps {
  readonly message: string
  readonly onRetry: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className={styles.errorState} role="alert">
      <p>{message}</p>
      <button className={styles.retryButton} onClick={onRetry} type="button">
        Retry
      </button>
    </div>
  )
}
