import { useCallback, useEffect, useRef, useState } from 'react'
import { BooksApiError, getBookCatalogueSnapshot } from '../services/booksApi'
import type { BookCatalog, BookCatalogSnapshot } from '../models/bookCatalog'

interface BooksState {
  readonly hardcoverOnly: boolean
  readonly snapshot: BookCatalogSnapshot | null
  readonly isLoading: boolean
  readonly error: string | null
}

export interface UseBooksResult {
  readonly hardcoverOnly: boolean
  readonly catalogue: BookCatalog | null
  readonly isLoading: boolean
  readonly error: string | null
  readonly setHardcoverOnly: (hardcoverOnly: boolean) => void
  readonly retry: () => void
  readonly refresh: () => void
}

const initialState: BooksState = {
  hardcoverOnly: false,
  snapshot: null,
  isLoading: true,
  error: null,
}

export function useBooks(): UseBooksResult {
  const [state, setState] = useState(initialState)
  const requestId = useRef(0)
  const activeController = useRef<AbortController | null>(null)

  const refresh = useCallback(() => {
    if (activeController.current && !activeController.current.signal.aborted) {
      return
    }

    const controller = new AbortController()
    const currentRequestId = ++requestId.current
    activeController.current = controller
    setState((current) => ({ ...current, isLoading: true, error: null }))

    void getBookCatalogueSnapshot(controller.signal)
      .then((snapshot) => {
        if (controller.signal.aborted || requestId.current !== currentRequestId) {
          return
        }

        setState((current) => ({ ...current, snapshot, isLoading: false, error: null }))
      })
      .catch((error: unknown) => {
        if (
          controller.signal.aborted ||
          isAbortError(error) ||
          requestId.current !== currentRequestId
        ) {
          return
        }

        setState((current) => ({
          ...current,
          isLoading: false,
          error: getSafeErrorMessage(error),
        }))
      })
      .finally(() => {
        if (requestId.current === currentRequestId) {
          activeController.current = null
        }
      })
  }, [])

  useEffect(() => {
    let isCurrentEffect = true
    const requestIdRef = requestId
    const activeControllerRef = activeController
    queueMicrotask(() => {
      if (isCurrentEffect) {
        refresh()
      }
    })

    return () => {
      isCurrentEffect = false
      requestIdRef.current++
      activeControllerRef.current?.abort()
      activeControllerRef.current = null
    }
  }, [refresh])

  const setHardcoverOnly = useCallback((hardcoverOnly: boolean) => {
    setState((current) =>
      current.hardcoverOnly === hardcoverOnly ? current : { ...current, hardcoverOnly },
    )
  }, [])

  const catalogue = state.snapshot
    ? state.hardcoverOnly
      ? state.snapshot.hardcoverBooks
      : state.snapshot.allBooks
    : null

  return {
    hardcoverOnly: state.hardcoverOnly,
    catalogue,
    isLoading: state.isLoading,
    error: state.error,
    setHardcoverOnly,
    retry: refresh,
    refresh,
  }
}

function getSafeErrorMessage(error: unknown): string {
  if (error instanceof BooksApiError) {
    return error.message
  }

  return 'Unable to load books right now. Please try again.'
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}
