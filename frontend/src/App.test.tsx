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

  it('loads and displays the selected book groups', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ adults: ['Hamlet', 'Pride and Prejudice'], children: ['Matilda'] }),
      )
      .mockResolvedValueOnce(jsonResponse({ adults: ['Hamlet'], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(screen.getByRole('heading', { name: 'Book owners', level: 1 })).toBeInTheDocument()
    expect(screen.getByText("Explore books grouped by their owners' age.")).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Adults (2)' })).toBeInTheDocument()
    expect(screen.getByText('Pride and Prejudice')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/books?hardcoverOnly=false',
      expect.objectContaining({ method: 'GET' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Hardcover only' }))

    expect(await screen.findByRole('heading', { name: 'Adults (1)' })).toBeInTheDocument()
    expect(screen.queryByText('Pride and Prejudice')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hardcover only' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
