import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  })
}

describe('App', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('renders the page title and announces loading before showing both groups', async () => {
    let resolveResponse: (response: Response) => void = () => {
      throw new Error('The mocked response was not initialized.')
    }
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve
    })
    const fetchMock = vi.fn().mockReturnValueOnce(pendingResponse)
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(screen.getByRole('heading', { name: 'Owners and Books', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading books...')

    await act(async () => {
      resolveResponse(
        jsonResponse({
          adults: ['Hamlet', 'Pride and Prejudice'],
          children: ['Matilda'],
        }),
      )
    })

    expect(screen.getByRole('heading', { name: /Books owned by Adults/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Books owned by Children/ })).toBeInTheDocument()
    expect(screen.getAllByRole('list')).toHaveLength(2)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Pride and Prejudice')).toBeInTheDocument()
    expect(screen.getByText('Matilda')).toBeInTheDocument()
  })

  it('filters hardcover books and switches back to all books with the keyboard', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          adults: ['Hamlet', 'Pride and Prejudice'],
          children: ['Matilda', 'The Hobbit'],
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ adults: ['Hamlet'], children: ['The Hobbit'] }))
      .mockResolvedValueOnce(
        jsonResponse({
          adults: ['Hamlet', 'Pride and Prejudice'],
          children: ['Matilda', 'The Hobbit'],
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    const getBooksButton = screen.getByRole('button', { name: /Get Books/ })
    const hardcoverButton = screen.getByRole('button', { name: /Hardcover only/ })

    expect(getBooksButton).toHaveAttribute('aria-pressed', 'true')
    expect(hardcoverButton).toHaveAttribute('aria-pressed', 'false')
    expect(await screen.findByText('Pride and Prejudice')).toBeInTheDocument()

    await user.click(hardcoverButton)

    expect(
      await screen.findByRole('heading', { name: /Hardcover Books owned by Adults/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Hardcover Books owned by Children/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Pride and Prejudice')).not.toBeInTheDocument()
    expect(hardcoverButton).toHaveAttribute('aria-pressed', 'true')
    expect(getBooksButton).toHaveAttribute('aria-pressed', 'false')

    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(getBooksButton).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(await screen.findByText('Pride and Prejudice')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Books owned by Adults/ })).toBeInTheDocument()
    expect(getBooksButton).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  })

  it('shows a meaningful empty state for both groups', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ adults: [], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(await screen.findByText('No books owned by adults were found.')).toBeInTheDocument()
    expect(screen.getByText('No books owned by children were found.')).toBeInTheDocument()
  })

  it('shows a safe API error and retries successfully by keyboard', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            title: 'Bad Gateway',
            status: 502,
            detail: 'Sensitive upstream details',
          },
          502,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ adults: ['Hamlet'], children: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    const error = await screen.findByRole('alert')
    expect(error).toHaveTextContent('Books are temporarily unavailable.')
    expect(error).not.toHaveTextContent('Sensitive upstream details')

    const retryButton = screen.getByRole('button', { name: 'Retry' })
    retryButton.focus()
    await user.keyboard('{Enter}')

    expect(
      await screen.findByRole('heading', { name: /Books owned by Adults/ }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
