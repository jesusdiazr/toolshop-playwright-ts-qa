import { test, expect } from '@fixtures/test.fixtures';
import { PaginatedResponse, Product } from '@utils/api.client';
import { dollarsToCents } from '@utils/currency';

test.describe('Cart calculations @p0', () => {
  test('calculates line totals and cart total accurately for multiple items', async ({
    homePage,
    productPage,
    cartPage,
    apiClient,
  }) => {
    // Pick two in-stock, non-rental products from the API instead of hardcoding IDs
    const productsResp = await apiClient.getProducts({ page: 1 });
    expect(productsResp.status()).toBe(200);
    const catalog = (await productsResp.json()) as PaginatedResponse<Product>;

    const purchasable = catalog.data.filter(
      (p) => p.price > 0 && p.in_stock !== false && p.is_rental !== true
    );
    expect(
      purchasable.length,
      'Need at least 2 in-stock products to test cart totals'
    ).toBeGreaterThanOrEqual(2);

    const [firstProduct, secondProduct] = purchasable;
    const firstQty = 2;
    const secondQty = 1;

    // Add first item (qty 2) and confirm the product page price matches the API
    await productPage.goto(firstProduct.id);
    expect(await productPage.getUnitPriceCents()).toBe(dollarsToCents(firstProduct.price));
    await productPage.setQuantity(firstQty);
    await productPage.addToCart(firstQty);

    // Add second item (qty 1) and confirm the cart badge updates
    await productPage.goto(secondProduct.id);
    expect(await productPage.getUnitPriceCents()).toBe(dollarsToCents(secondProduct.price));
    await productPage.addToCart(firstQty + secondQty);

    // Open checkout and verify each row and the final total in integer cents
    await homePage.openCart();
    await expect(cartPage.cartRows).toHaveCount(2);
    const cartItems = await cartPage.getItems();
    expect(cartItems).toHaveLength(2);

    const firstRow = cartItems.find((item) => item.title === firstProduct.name.trim());
    const secondRow = cartItems.find((item) => item.title === secondProduct.name.trim());

    if (!firstRow) {
      throw new Error(`Expected "${firstProduct.name}" in cart`);
    }
    if (!secondRow) {
      throw new Error(`Expected "${secondProduct.name}" in cart`);
    }

    const expectedFirstUnit = dollarsToCents(firstProduct.price);
    const expectedSecondUnit = dollarsToCents(secondProduct.price);
    const expectedFirstLine = expectedFirstUnit * firstQty;
    const expectedSecondLine = expectedSecondUnit * secondQty;

    expect(firstRow.quantity).toBe(firstQty);
    expect(firstRow.unitPriceCents).toBe(expectedFirstUnit);
    expect(firstRow.linePriceCents).toBe(expectedFirstLine);

    expect(secondRow.quantity).toBe(secondQty);
    expect(secondRow.unitPriceCents).toBe(expectedSecondUnit);
    expect(secondRow.linePriceCents).toBe(expectedSecondLine);

    const expectedGrandTotal = expectedFirstLine + expectedSecondLine;
    await expect.poll(() => cartPage.getTotalCents()).toBe(expectedGrandTotal);
    await expect(cartPage.proceedButton).toBeEnabled();
  });
});
