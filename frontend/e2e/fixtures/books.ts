export const allBooks = {
  adults: ['Adult Book Alpha', 'Adult Book Beta'],
  children: ['Child Book Alpha'],
}

export const hardcoverBooks = {
  adults: ['Adult Hardcover Book'],
  children: ['Child Hardcover Book'],
}

export const bookCatalogue = {
  allBooks,
  hardcoverBooks,
}

export const refreshedCatalogue = {
  allBooks: {
    adults: ['Refreshed Adult Book'],
    children: ['Refreshed Child Book'],
  },
  hardcoverBooks: {
    adults: ['Refreshed Adult Hardcover Book'],
    children: [],
  },
}

export const upstreamProblem = {
  title: 'Bad Gateway',
  status: 502,
  detail: 'Sensitive test upstream details',
}
