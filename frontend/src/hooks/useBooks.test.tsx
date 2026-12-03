import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBooks } from './useBooks'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  })
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error('Deferred promise was not initialized.')
  }
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })

  return { promise, resolve }
}

function BooksHookHarness() {
  const { hardcoverOnly, catalogue, isLoading, error, setHardcoverOnly, retry, refresh } =
    useBooks()

  return (
    <>
      <button onClick={() => setHardcoverOnly(false)} type="button">
        Get Books
      </button>
      <button onClick={() => setHardcoverOnly(true)} type="button">
        Hardcover only
      </button>
      <button onClick={retry} type="button">
        Retry
      </button>
      <button onClick={refresh} type="button">
        Refresh
      </button>
      <output data-testid="filter">{hardcoverOnly ? 'Hardcover only' : 'All books'}</output>
      {isLoading && <p role="status">Loading</p>}
      {error && <p role="alert">{error}</p>}
      {catalogue && (
        <output data-testid="catalogue">
          {[...catalogue.adults, ...catalogue.children].join(', ')}
        </output>
      )}
    </>
  )
}

describe('useBooks', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('ignores a stale response after a rapid filter change', async () => {
    const allBooksRequest = deferred<Response>()
    const hardcoverRequest = deferred<Response>()
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => allBooksRequest.promise)
      .mockImplementationOnce(() => hardcoverRequest.promise)
    vi.stubGlobal('fetch', fetchMock)

    render(<BooksHookHarness />)
    fireEvent.click(screen.getByRole('button', { name: 'Hardcover only' }))

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
    expect(screen.getByTestId('filter')).toHaveTextContent('Hardcover only')

    await act(async () => {
      hardcoverRequest.resolve(jsonResponse({ adults: ['Hardcover title'], children: [] }))
    })
    expect(await screen.findByTestId('catalogue')).toHaveTextContent('Hardcover title')

    await act(async () => {
      allBooksRequest.resolve(jsonResponse({ adults: ['Stale all-books title'], children: [] }))
    })

    expect(screen.getByTestId('catalogue')).toHaveTextContent('Hardcover title')
    expect(screen.getByTestId('catalogue')).not.toHaveTextContent('Stale all-books title')
  })

  it('clears results on filter failure and supports retry and refresh', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ adults: ['All-books title'], children: [] }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            title: 'Bad Gateway',
            status: 502,
            detail: 'Sensitive upstream failure',
          },
          502,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ adults: ['Hardcover title'], children: [] }))
      .mockResolvedValueOnce(jsonResponse({ adults: ['Refreshed title'], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<BooksHookHarness />)
    expect(await screen.findByTestId('catalogue')).toHaveTextContent('All-books title')

    fireEvent.click(screen.getByRole('button', { name: 'Hardcover only' }))
    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent('Books are temporarily unavailable.')
    expect(alert).not.toHaveTextContent('Sensitive upstream failure')
    expect(screen.queryByTestId('catalogue')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('catalogue')).toHaveTextContent('Hardcover title')

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(screen.getByTestId('catalogue')).toHaveTextContent('Hardcover title')
    expect(screen.getByTestId('filter')).toHaveTextContent('Hardcover only')

    await waitFor(() =>
      expect(screen.getByTestId('catalogue')).toHaveTextContent('Refreshed title'),
    )
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })
})
