import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { allBooks, hardcoverBooks, upstreamProblem } from './fixtures/books.js'

const booksApiRoute = /\/api\/v1\/books\?hardcoverOnly=(?:true|false)$/

async function interceptBookCatalog(page: Page) {
  await page.route(booksApiRoute, async (route) => {
    const requestUrl = new URL(route.request().url())
    const hardcoverOnly = requestUrl.searchParams.get('hardcoverOnly') === 'true'
    const body = hardcoverOnly ? hardcoverBooks : allBooks

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    })
  })
}

async function getColumnCount(page: Page): Promise<number> {
  const grid = page.locator('main [aria-busy="false"] > div')
  const columns = await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns)
  return columns.trim().split(/\s+/).length
}

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))

  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport)
}

test('uses two book columns on desktop at 1280px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await interceptBookCatalog(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()

  expect(await getColumnCount(page)).toBe(2)

  const adultGroup = await page.getByRole('region', { name: /Books owned by Adults/ }).boundingBox()
  const childrenGroup = await page
    .getByRole('region', { name: /Books owned by Children/ })
    .boundingBox()

  expect(adultGroup).not.toBeNull()
  expect(childrenGroup).not.toBeNull()
  if (!adultGroup || !childrenGroup) {
    throw new Error('Expected both book groups to have layout boxes.')
  }
  expect(childrenGroup.x).toBeGreaterThan(adultGroup.x)
  expect(Math.abs(childrenGroup.y - adultGroup.y)).toBeLessThanOrEqual(1)
  await expectNoHorizontalOverflow(page)
})

test('stacks groups and keeps controls within a 390px mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await interceptBookCatalog(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()

  expect(await getColumnCount(page)).toBe(1)

  const adultGroup = await page.getByRole('region', { name: /Books owned by Adults/ }).boundingBox()
  const childrenGroup = await page
    .getByRole('region', { name: /Books owned by Children/ })
    .boundingBox()
  const filterButton = await page.getByRole('button', { name: /Get Books/ }).boundingBox()

  expect(adultGroup).not.toBeNull()
  expect(childrenGroup).not.toBeNull()
  expect(filterButton).not.toBeNull()
  if (!adultGroup || !childrenGroup || !filterButton) {
    throw new Error('Expected book groups and filter buttons to have layout boxes.')
  }
  expect(childrenGroup.y).toBeGreaterThan(adultGroup.y)
  expect(childrenGroup.x).toBeCloseTo(adultGroup.x, 0)
  expect(filterButton.width).toBeGreaterThanOrEqual(320)
  await expectNoHorizontalOverflow(page)
})

test('switches from one column at 600px to two at 601px', async ({ page }) => {
  await interceptBookCatalog(page)
  await page.setViewportSize({ width: 600, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()

  expect(await getColumnCount(page)).toBe(1)
  await expectNoHorizontalOverflow(page)

  await page.setViewportSize({ width: 601, height: 900 })
  expect(await getColumnCount(page)).toBe(2)
  await expectNoHorizontalOverflow(page)
})

test('loads all titles, filters hardcovers, and switches back to all books', async ({ page }) => {
  await interceptBookCatalog(page)
  await page.goto('/')

  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()
  await expect(page.getByText('Adult Book Alpha')).toBeVisible()
  await expect(page.getByText('Child Book Alpha')).toBeVisible()

  await page.getByRole('button', { name: /Hardcover only/ }).click()
  await expect(page.getByRole('heading', { name: /Hardcover Books owned by Adults/ })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: /Hardcover Books owned by Children/ }),
  ).toBeVisible()
  await expect(page.getByText('Adult Hardcover Book')).toBeVisible()
  await expect(page.getByText('Adult Book Alpha')).toHaveCount(0)

  await page.getByRole('button', { name: /Get Books/ }).click()
  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()
  await expect(page.getByText('Adult Book Alpha')).toBeVisible()
  await expect(page.getByRole('button', { name: /Get Books/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('shows a safe error and retries successfully', async ({ page }) => {
  let shouldFail = true
  await page.route(booksApiRoute, async (route) => {
    if (shouldFail) {
      await route.fulfill({
        status: 502,
        contentType: 'application/problem+json',
        body: JSON.stringify(upstreamProblem),
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(allBooks),
    })
  })
  await page.goto('/')

  const error = page.getByRole('alert')
  await expect(error).toContainText('Books are temporarily unavailable.')
  await expect(error).not.toContainText(upstreamProblem.detail)

  shouldFail = false
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()
  await expect(page.getByText('Adult Book Alpha')).toBeVisible()
})

test('has no automated accessibility violations for the catalogue', async ({ page }) => {
  await interceptBookCatalog(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Books owned by Adults/ })).toBeVisible()

  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(accessibility.violations).toEqual([])
})
