import styles from './BooksPage.module.css'

interface EmptyStateProps {
  readonly ownerGroup: 'Adults' | 'Children'
}

export function EmptyState({ ownerGroup }: EmptyStateProps) {
  return (
    <p className={styles.emptyState} role="status">
      No books owned by {ownerGroup.toLowerCase()} were found.
    </p>
  )
}
