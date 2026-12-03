import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('App', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('loads the default groups and updates the headings for hardcover results', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ adults: ['Hamlet', 'Pride and Prejudice'], children: ['Matilda'] }),
      )
      .mockResolvedValueOnce(jsonResponse({ adults: ['Hamlet'], children: ['Matilda'] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(screen.getByRole('heading', { name: 'Owners and Books', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading books...')
    expect(
      await screen.findByRole('heading', { name: /Books owned by Adults/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Books owned by Children/ })).toBeInTheDocument()
    expect(screen.getByText('Pride and Prejudice')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/books?hardcoverOnly=false',
      expect.objectContaining({ method: 'GET' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Hardcover only' }))

    expect(
      await screen.findByRole('heading', { name: /Hardcover Books owned by Adults/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Hardcover Books owned by Children/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Pride and Prejudice')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hardcover only' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('shows an empty state for each group when no books are returned', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ adults: [], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(await screen.findByText('No books owned by adults were found.')).toBeInTheDocument()
    expect(screen.getByText('No books owned by children were found.')).toBeInTheDocument()
  })

  it('shows a safe error and retries the selected request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: 'Bad Gateway',
            status: 502,
            detail: 'Sensitive upstream details',
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ adults: ['Hamlet'], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    const error = await screen.findByRole('alert')
    expect(error).toHaveTextContent('Books are temporarily unavailable.')
    expect(error).not.toHaveTextContent('Sensitive upstream details')

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(
      await screen.findByRole('heading', { name: /Books owned by Adults/ }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
