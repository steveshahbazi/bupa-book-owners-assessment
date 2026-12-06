import styles from './BooksPage.module.css'

interface EmptyStateProps {
  readonly ownerGroup: 'Adults' | 'Children'
  readonly searchTerm: string
}

export function EmptyState({ ownerGroup, searchTerm }: EmptyStateProps) {
  const message = searchTerm.trim()
    ? `No matching books owned by ${ownerGroup.toLowerCase()} were found.`
    : `No books owned by ${ownerGroup.toLowerCase()} were found.`

  return (
    <p className={styles.emptyState} role="status">
      {message}
    </p>
  )
}
