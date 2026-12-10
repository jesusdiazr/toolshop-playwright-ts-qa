import { expect, Locator, Page } from '@playwright/test';

export class HomePage {
  readonly searchInput: Locator;
  readonly searchSubmitButton: Locator;
  readonly searchResetButton: Locator;
  readonly sortDropdown: Locator;
  readonly productCards: Locator;
  readonly productNames: Locator;
  readonly productPrices: Locator;
  readonly navCartLink: Locator;
  readonly cartQuantityBadge: Locator;
  readonly navSignInLink: Locator;
  readonly navUserMenu: Locator;
  readonly noResultsMessage: Locator;

  constructor(private readonly page: Page) {
    this.searchInput = page.getByTestId('search-query');
    this.searchSubmitButton = page.getByTestId('search-submit');
    this.searchResetButton = page.getByTestId('search-reset');
    this.sortDropdown = page.getByTestId('sort');
    this.productCards = page.locator('a[data-test^="product-"]');
    this.productNames = page.getByTestId('product-name');
    this.productPrices = page.getByTestId('product-price');
    this.navCartLink = page.getByTestId('nav-cart');
    this.cartQuantityBadge = page.getByTestId('cart-quantity');
    this.navSignInLink = page.getByTestId('nav-sign-in');
    this.navUserMenu = page.getByTestId('nav-menu');
    this.noResultsMessage = page.getByTestId('no-results');
  }

  async goto(): Promise<void> {
    // Skip networkidle because Toolshop keeps background requests open.
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(this.productCards.first()).toBeVisible();
  }

  async search(term: string): Promise<void> {
    const searchResponsePromise = this.page.waitForResponse(
      (resp) =>
        resp.url().includes('/products/search') &&
        ['GET', 'QUERY'].includes(resp.request().method())
    );

    await this.searchInput.fill(term);
    await this.searchSubmitButton.click();

    const response = await searchResponsePromise;
    expect(response.status(), 'Search API should return 200').toBe(200);
    await expect(
      this.page.getByRole('heading', { name: `Searched for: ${term}` })
    ).toBeVisible();
  }

  async getProductNames(): Promise<string[]> {
    const rawNames = await this.productNames.allTextContents();
    return rawNames.map((name) => name.trim()).filter(Boolean);
  }

  async openProductById(productId: string): Promise<void> {
    await this.page.goto(`/product/${productId}`, { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByTestId('product-name')).toBeVisible();
  }

  async openCart(): Promise<void> {
    await this.navCartLink.click();
    await expect(this.page).toHaveURL(/\/checkout/);
  }
}
