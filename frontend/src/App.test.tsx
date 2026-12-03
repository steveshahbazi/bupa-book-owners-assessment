import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const snapshot = {
  allBooks: {
    adults: ['Hamlet', 'Pride and Prejudice'],
    children: ['Matilda', 'The Hobbit'],
  },
  hardcoverBooks: {
    adults: ['Hamlet'],
    children: ['The Hobbit'],
  },
}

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

  it('renders loading accessibly and displays both groups from the initial snapshot', async () => {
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
      resolveResponse(jsonResponse(snapshot))
    })

    expect(screen.getByRole('heading', { name: /Books owned by Adults/ })).toHaveTextContent(
      '2 books',
    )
    expect(screen.getByRole('heading', { name: /Books owned by Children/ })).toHaveTextContent(
      '2 books',
    )
    expect(screen.getAllByRole('list')).toHaveLength(2)
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText('Pride and Prejudice')).toBeInTheDocument()
    expect(screen.getByText('Matilda')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('switches filters immediately without making additional API requests', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(snapshot))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    const getBooksButton = screen.getByRole('button', { name: /Get Books/ })
    const hardcoverButton = screen.getByRole('button', { name: /Hardcover only/ })

    expect(getBooksButton).toHaveAttribute('aria-pressed', 'true')
    expect(hardcoverButton).toHaveAttribute('aria-pressed', 'false')
    expect(await screen.findByText('Pride and Prejudice')).toBeInTheDocument()

    await user.click(hardcoverButton)
    expect(
      screen.getByRole('heading', { name: /Hardcover Books owned by Adults/ }),
    ).toHaveTextContent('1 book')
    expect(screen.queryByText('Pride and Prejudice')).not.toBeInTheDocument()
    expect(hardcoverButton).toHaveAttribute('aria-pressed', 'true')

    await user.click(hardcoverButton)
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(getBooksButton).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.click(hardcoverButton)
    await user.click(getBooksButton)

    expect(screen.getByRole('heading', { name: /Books owned by Adults/ })).toHaveTextContent(
      '2 books',
    )
    expect(screen.getByText('Pride and Prejudice')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows empty states for empty and partial age groups', async () => {
    const user = userEvent.setup()
    const partialSnapshot = {
      allBooks: { adults: [], children: ['Child title'] },
      hardcoverBooks: { adults: [], children: [] },
    }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(partialSnapshot))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(await screen.findByText('No books owned by adults were found.')).toBeInTheDocument()
    expect(screen.getByText('Child title')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Hardcover only/ }))

    expect(
      screen.getByRole('heading', { name: /Hardcover Books owned by Adults/ }),
    ).toHaveTextContent('0 books')
    expect(screen.getByText('No books owned by children were found.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
