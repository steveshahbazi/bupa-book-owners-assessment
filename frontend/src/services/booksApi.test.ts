import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBookCatalogueSnapshot } from './booksApi'

const snapshot = {
  allBooks: { adults: ['All-books title'], children: ['All-books child'] },
  hardcoverBooks: { adults: ['Hardcover title'], children: [] },
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  })
}

describe('getBookCatalogueSnapshot', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('requests the complete catalogue snapshot', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(snapshot))
    vi.stubGlobal('fetch', fetchMock)
    const signal = new AbortController().signal

    await expect(getBookCatalogueSnapshot(signal)).resolves.toEqual(snapshot)

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/books/catalogue',
      expect.objectContaining({ method: 'GET', signal }),
    )
  })

  it('converts network errors to a safe user-facing error', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Internal connection details'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBookCatalogueSnapshot()).rejects.toMatchObject({
      name: 'BooksApiError',
      message: 'Could not connect to the book service. Check your connection and try again.',
    })
  })

  it('maps ProblemDetails without exposing its internal detail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          title: 'Bad Gateway',
          status: 502,
          detail: 'Internal upstream response and stack trace',
        },
        502,
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBookCatalogueSnapshot()).rejects.toMatchObject({
      name: 'BooksApiError',
      status: 502,
      message: 'Books are temporarily unavailable. Please try again shortly.',
    })
  })

  it('rejects invalid nested catalogue response shapes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ allBooks: { adults: ['Hamlet', 42], children: [] } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBookCatalogueSnapshot()).rejects.toThrow(
      'The book service returned an invalid response.',
    )
  })

  it('accepts empty adult and child groups in both views', async () => {
    const emptySnapshot = {
      allBooks: { adults: [], children: [] },
      hardcoverBooks: { adults: [], children: [] },
    }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(emptySnapshot))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBookCatalogueSnapshot()).resolves.toEqual(emptySnapshot)
  })

  it('handles invalid JSON without exposing its contents', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Sensitive invalid upstream response', {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBookCatalogueSnapshot()).rejects.toMatchObject({
      name: 'BooksApiError',
      message: 'The book service returned an invalid response.',
    })
  })

  it('propagates caller cancellation', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'))
    vi.stubGlobal('fetch', fetchMock)
    controller.abort()

    const request = getBookCatalogueSnapshot(controller.signal)

    await expect(request).rejects.toMatchObject({
      name: 'AbortError',
    })
  })
})
