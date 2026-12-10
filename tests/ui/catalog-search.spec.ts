import { test, expect } from '@fixtures/test.fixtures';
import { PaginatedResponse, Product } from '@utils/api.client';

test.describe('Catalog search @smoke @p0', () => {
  test('shows the same products in the UI as the search API', async ({
    homePage,
    apiClient,
  }) => {
    const searchTerm = 'Pliers';

    // Query the API first so we have the expected result set to compare against
    const apiResponse = await apiClient.searchProducts(searchTerm);
    expect(apiResponse.status()).toBe(200);
    const apiPayload = (await apiResponse.json()) as PaginatedResponse<Product>;
    expect(
      apiPayload.data.length,
      `Expected at least one API result for "${searchTerm}"`
    ).toBeGreaterThan(0);

    // Run the same search in the UI
    await homePage.goto();
    await homePage.search(searchTerm);

    // Check that the rendered cards match the API count and keyword
    const uiNames = await homePage.getProductNames();
    expect(uiNames.length).toBeGreaterThan(0);
    expect(uiNames.length).toBe(Math.min(apiPayload.data.length, apiPayload.per_page));

    for (const name of uiNames) {
      expect(
        name.toLowerCase(),
        `Unexpected search result "${name}" for "${searchTerm}"`
      ).toContain(searchTerm.toLowerCase());
    }
  });

  test('shows an empty state when a search matches no products', async ({
    homePage,
  }) => {
    await homePage.goto();
    await homePage.search('non-existent-sku-xyz-99999');

    await expect(homePage.productCards).toHaveCount(0);
    await expect(homePage.noResultsMessage).toBeVisible();
  });
});
