import type { BookCatalog, BookCatalogSnapshot } from '../models/bookCatalog'

const BOOK_CATALOGUE_ENDPOINT = '/api/v1/books/catalogue'
const GENERIC_ERROR_MESSAGE = 'Unable to load books right now. Please try again.'

interface ProblemDetails {
  readonly status?: number
  readonly title?: string
  readonly detail?: string
  readonly type?: string
  readonly instance?: string
}

export class BooksApiError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'BooksApiError'
    this.status = status
  }
}

export async function getBookCatalogueSnapshot(signal?: AbortSignal): Promise<BookCatalogSnapshot> {
  let response: Response

  try {
    response = await fetch(BOOK_CATALOGUE_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json, application/problem+json' },
      signal,
    })
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw error
    }

    throw new BooksApiError(
      'Could not connect to the book service. Check your connection and try again.',
    )
  }

  signal?.throwIfAborted()

  if (!response.ok) {
    const problem = await readProblemDetails(response, signal)
    const status = problem?.status === response.status ? problem.status : response.status

    throw new BooksApiError(getHttpErrorMessage(status), status)
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw error
    }

    throw new BooksApiError('The book service returned an invalid response.')
  }

  signal?.throwIfAborted()

  if (!isBookCatalogSnapshot(payload)) {
    throw new BooksApiError('The book service returned an invalid response.', response.status)
  }

  return payload
}

function isBookCatalogSnapshot(value: unknown): value is BookCatalogSnapshot {
  return isRecord(value) && isBookCatalog(value.allBooks) && isBookCatalog(value.hardcoverBooks)
}

function isBookCatalog(value: unknown): value is BookCatalog {
  return (
    isRecord(value) &&
    Array.isArray(value.adults) &&
    value.adults.every((title: unknown) => typeof title === 'string') &&
    Array.isArray(value.children) &&
    value.children.every((title: unknown) => typeof title === 'string')
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseProblemDetails(value: unknown): ProblemDetails | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  return {
    ...(typeof value.status === 'number' && Number.isInteger(value.status)
      ? { status: value.status }
      : {}),
    ...(typeof value.title === 'string' ? { title: value.title } : {}),
    ...(typeof value.detail === 'string' ? { detail: value.detail } : {}),
    ...(typeof value.type === 'string' ? { type: value.type } : {}),
    ...(typeof value.instance === 'string' ? { instance: value.instance } : {}),
  }
}

async function readProblemDetails(
  response: Response,
  signal?: AbortSignal,
): Promise<ProblemDetails | undefined> {
  try {
    const payload: unknown = await response.json()
    return parseProblemDetails(payload)
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw error
    }

    return undefined
  }
}

function getHttpErrorMessage(status: number): string {
  if (status === 502 || status === 503 || status === 504) {
    return 'Books are temporarily unavailable. Please try again shortly.'
  }

  if (status === 400) {
    return 'The book request could not be completed. Please try again.'
  }

  return GENERIC_ERROR_MESSAGE
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}
