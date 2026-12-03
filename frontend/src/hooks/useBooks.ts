import { useCallback, useEffect, useState } from 'react'
import { BooksApiError, getBooks } from '../services/booksApi'
import type { BookCatalog } from '../models/bookCatalog'

interface BooksState {
  readonly hardcoverOnly: boolean
  readonly catalogue: BookCatalog | null
  readonly isLoading: boolean
  readonly error: string | null
  readonly requestId: number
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
  catalogue: null,
  isLoading: true,
  error: null,
  requestId: 0,
}

export function useBooks(): UseBooksResult {
  const [state, setState] = useState(initialState)
  const { hardcoverOnly, requestId } = state

  useEffect(() => {
    const controller = new AbortController()

    void getBooks(hardcoverOnly, controller.signal)
      .then((catalogue) => {
        setState((current) =>
          current.requestId === requestId
            ? { ...current, catalogue, isLoading: false, error: null }
            : current,
        )
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return
        }

        setState((current) =>
          current.requestId === requestId
            ? { ...current, isLoading: false, error: getSafeErrorMessage(error) }
            : current,
        )
      })

    return () => controller.abort()
  }, [hardcoverOnly, requestId])

  const setHardcoverOnly = useCallback((hardcoverOnly: boolean) => {
    setState((current) => ({
      ...current,
      hardcoverOnly,
      catalogue: current.hardcoverOnly === hardcoverOnly ? current.catalogue : null,
      isLoading: true,
      error: null,
      requestId: current.requestId + 1,
    }))
  }, [])

  const refresh = useCallback(() => {
    setState((current) => ({
      ...current,
      isLoading: true,
      error: null,
      requestId: current.requestId + 1,
    }))
  }, [])

  return {
    hardcoverOnly: state.hardcoverOnly,
    catalogue: state.catalogue,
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
