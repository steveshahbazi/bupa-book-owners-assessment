import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the project heading and objective', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Book owners', level: 1 })).toBeInTheDocument()
    expect(screen.getByText("Explore books grouped by their owners' age.")).toBeInTheDocument()
  })
})
