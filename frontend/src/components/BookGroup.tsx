import { useId } from 'react'
import { EmptyState } from './EmptyState'
import styles from './BooksPage.module.css'

type OwnerGroup = 'Adults' | 'Children'

interface BookGroupProps {
  readonly ownerGroup: OwnerGroup
  readonly books: readonly string[]
  readonly hardcoverOnly: boolean
  readonly searchTerm: string
}

export function BookGroup({ ownerGroup, books, hardcoverOnly, searchTerm }: BookGroupProps) {
  const headingId = useId()
  const heading = `${hardcoverOnly ? 'Hardcover ' : ''}Books owned by ${ownerGroup}`

  return (
    <section aria-labelledby={headingId} className={styles.group}>
      <h2 className={styles.groupHeading} id={headingId}>
        {heading}
        <span className={styles.bookCount}>
          {books.length} {books.length === 1 ? 'book' : 'books'}
        </span>
      </h2>
      {books.length > 0 ? (
        <ul className={styles.bookList}>
          {books.map((title, index) => (
            <li className={styles.bookTitle} key={`${title}-${index}`}>
              {title}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState ownerGroup={ownerGroup} searchTerm={searchTerm} />
      )}
    </section>
  )
}
