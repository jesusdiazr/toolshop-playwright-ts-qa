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
    // The UI shows one page of results, so the whole result set must fit on that page
    expect(apiPayload.total).toBeLessThanOrEqual(apiPayload.per_page);

    // Run the same search in the UI
    await homePage.goto();
    await homePage.search(searchTerm);

    // The UI should show exactly the same products as the API (compared by sorted name)
    const expectedNames = apiPayload.data.map((p) => p.name.trim()).sort();
    await expect
      .poll(async () => (await homePage.getProductNames()).sort())
      .toEqual(expectedNames);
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
