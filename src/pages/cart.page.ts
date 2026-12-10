import { expect, Locator, Page } from '@playwright/test';
import { parsePriceToCents } from '@utils/currency';

export interface CartItem {
  title: string;
  quantity: number;
  unitPriceCents: number;
  linePriceCents: number;
}

export class CartPage {
  readonly cartRows: Locator;
  readonly cartTotal: Locator;
  readonly proceedButton: Locator;

  constructor(private readonly page: Page) {
    this.cartRows = page.locator('tbody tr');
    this.cartTotal = page.getByTestId('cart-total');
    this.proceedButton = page.getByTestId('proceed-1');
  }

  async goto(): Promise<void> {
    await this.page.goto('/checkout', { waitUntil: 'domcontentloaded' });
    await expect(this.cartTotal).toBeVisible();
  }

  async getItems(): Promise<CartItem[]> {
    await expect(this.cartRows.first()).toBeVisible();
    const rowCount = await this.cartRows.count();
    const items: CartItem[] = [];

    for (let i = 0; i < rowCount; i++) {
      const row = this.cartRows.nth(i);
      const title = (await row.getByTestId('product-title').innerText()).trim();
      const quantity = Number.parseInt(
        await row.getByTestId('product-quantity').inputValue(),
        10
      );
      const unitPriceCents = parsePriceToCents(
        await row.getByTestId('product-price').innerText()
      );
      const linePriceCents = parsePriceToCents(
        await row.getByTestId('line-price').innerText()
      );

      items.push({ title, quantity, unitPriceCents, linePriceCents });
    }

    return items;
  }

  async getTotalCents(): Promise<number> {
    const rawTotal = await this.cartTotal.innerText();
    return parsePriceToCents(rawTotal);
  }
}
