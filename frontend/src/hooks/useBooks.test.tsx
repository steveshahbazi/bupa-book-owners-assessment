import { StrictMode } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBooks } from './useBooks'

const snapshot = {
  allBooks: { adults: ['Adult all-book'], children: ['Child all-book'] },
  hardcoverBooks: { adults: ['Adult hardcover'], children: ['Child hardcover'] },
}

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
  const { hardcoverOnly, catalogue, isLoading, error, setHardcoverOnly, refresh } = useBooks()

  return (
    <>
      <button onClick={() => setHardcoverOnly(false)} type="button">
        Get Books
      </button>
      <button onClick={() => setHardcoverOnly(true)} type="button">
        Hardcover only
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

  it('loads one snapshot and changes filters locally, including repeated and rapid clicks', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(snapshot))
    vi.stubGlobal('fetch', fetchMock)

    render(<BooksHookHarness />)
    expect(await screen.findByTestId('catalogue')).toHaveTextContent(
      'Adult all-book, Child all-book',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Get Books' }))
    fireEvent.click(screen.getByRole('button', { name: 'Get Books' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hardcover only' }))
    fireEvent.click(screen.getByRole('button', { name: 'Get Books' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hardcover only' }))

    expect(screen.getByTestId('filter')).toHaveTextContent('Hardcover only')
    expect(screen.getByTestId('catalogue')).toHaveTextContent('Adult hardcover, Child hardcover')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('aborts obsolete StrictMode requests and ignores their late responses', async () => {
    const firstRequest = deferred<Response>()
    const secondRequest = deferred<Response>()
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)
    vi.stubGlobal('fetch', fetchMock)

    render(
      <StrictMode>
        <BooksHookHarness />
      </StrictMode>,
    )

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
    expect(fetchMock.mock.calls[1]?.[1]?.signal?.aborted).toBe(false)

    await act(async () => {
      secondRequest.resolve(jsonResponse(snapshot))
    })
    expect(await screen.findByTestId('catalogue')).toHaveTextContent('Adult all-book')

    await act(async () => {
      firstRequest.resolve(
        jsonResponse({
          allBooks: { adults: ['Obsolete response'], children: [] },
          hardcoverBooks: { adults: [], children: [] },
        }),
      )
    })

    expect(screen.getByTestId('catalogue')).not.toHaveTextContent('Obsolete response')
  })

  it('prevents duplicate refreshes while a snapshot request is in flight', async () => {
    const refreshRequest = deferred<Response>()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(snapshot))
      .mockReturnValueOnce(refreshRequest.promise)
    vi.stubGlobal('fetch', fetchMock)

    render(<BooksHookHarness />)
    expect(await screen.findByTestId('catalogue')).toHaveTextContent('Adult all-book')

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('catalogue')).toHaveTextContent('Adult all-book')

    await act(async () => {
      refreshRequest.resolve(
        jsonResponse({
          allBooks: { adults: ['Refreshed adult'], children: [] },
          hardcoverBooks: { adults: ['Refreshed hardcover'], children: [] },
        }),
      )
    })

    expect(await screen.findByTestId('catalogue')).toHaveTextContent('Refreshed adult')
  })
})
