import styles from './BooksPage.module.css'

interface LoadingStateProps {
  readonly hardcoverOnly: boolean
}

export function LoadingState({ hardcoverOnly }: LoadingStateProps) {
  return (
    <p aria-atomic="true" className={styles.loadingState} role="status">
      Loading {hardcoverOnly ? 'hardcover books' : 'books'}...
    </p>
  )
}
