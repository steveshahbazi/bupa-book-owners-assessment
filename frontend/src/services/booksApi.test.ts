import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBooks } from './booksApi'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  })
}

describe('getBooks', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    { hardcoverOnly: false, url: '/api/v1/books?hardcoverOnly=false' },
    { hardcoverOnly: true, url: '/api/v1/books?hardcoverOnly=true' },
  ])('requests the selected catalogue at $url', async ({ hardcoverOnly, url }) => {
    const catalogue = { adults: ['Hamlet'], children: [] }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(catalogue))
    vi.stubGlobal('fetch', fetchMock)
    const signal = new AbortController().signal

    await expect(getBooks(hardcoverOnly, signal)).resolves.toEqual(catalogue)

    expect(fetchMock).toHaveBeenCalledWith(url, expect.objectContaining({ method: 'GET', signal }))
  })

  it('converts network errors to a safe user-facing error', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Internal connection details'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBooks(false)).rejects.toMatchObject({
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

    await expect(getBooks(false)).rejects.toMatchObject({
      name: 'BooksApiError',
      status: 502,
      message: 'Books are temporarily unavailable. Please try again shortly.',
    })
  })

  it('rejects invalid catalogue response shapes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ adults: ['Hamlet', 42], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBooks(false)).rejects.toThrow('The book service returned an invalid response.')
  })

  it('accepts empty book groups', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ adults: [], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBooks(false)).resolves.toEqual({ adults: [], children: [] })
  })

  it('handles invalid JSON without exposing its contents', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Sensitive invalid upstream response', {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBooks(false)).rejects.toMatchObject({
      name: 'BooksApiError',
      message: 'The book service returned an invalid response.',
    })
  })

  it('propagates caller cancellation', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'))
    vi.stubGlobal('fetch', fetchMock)
    controller.abort()

    const request = getBooks(false, controller.signal)

    await expect(request).rejects.toMatchObject({
      name: 'AbortError',
    })
  })
})
