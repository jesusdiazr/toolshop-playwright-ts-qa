import { expect, Locator, Page } from '@playwright/test';
import { parsePriceToCents } from '@utils/currency';

export class ProductPage {
  readonly productName: Locator;
  readonly unitPrice: Locator;
  readonly quantityInput: Locator;
  readonly increaseQuantityButton: Locator;
  readonly addToCartButton: Locator;
  readonly cartQuantityBadge: Locator;
  readonly toastAlert: Locator;

  constructor(private readonly page: Page) {
    this.productName = page.getByTestId('product-name');
    this.unitPrice = page.getByTestId('unit-price');
    this.quantityInput = page.getByTestId('quantity');
    this.increaseQuantityButton = page.getByTestId('increase-quantity');
    this.addToCartButton = page.getByTestId('add-to-cart');
    this.cartQuantityBadge = page.getByTestId('cart-quantity');
    this.toastAlert = page.getByRole('alert');
  }

  async goto(productId: string): Promise<void> {
    await this.page.goto(`/product/${productId}`, { waitUntil: 'domcontentloaded' });
    await expect(this.productName).toBeVisible();
    await expect(this.unitPrice).toBeVisible();
  }

  async getUnitPriceCents(): Promise<number> {
    const rawPrice = await this.unitPrice.innerText();
    return parsePriceToCents(rawPrice);
  }

  async setQuantity(desiredQty: number): Promise<void> {
    if (desiredQty < 1) {
      throw new Error('Quantity must be at least 1');
    }

    // Click the + button instead of typing so Angular updates the form state
    const currentQty = Number.parseInt(await this.quantityInput.inputValue(), 10) || 1;
    for (let i = currentQty; i < desiredQty; i++) {
      await this.increaseQuantityButton.click();
    }
    await expect(this.quantityInput).toHaveValue(String(desiredQty));
  }

  async addToCart(expectedTotalCartCount: number): Promise<void> {
    await expect(this.addToCartButton).toBeEnabled();
    await this.addToCartButton.click();
    await expect(this.cartQuantityBadge).toHaveText(String(expectedTotalCartCount));
  }
}
