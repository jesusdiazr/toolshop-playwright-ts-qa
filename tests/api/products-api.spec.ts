import { test, expect } from '@fixtures/test.fixtures';
import { PaginatedResponse, Product } from '@utils/api.client';

test.describe('Products API @api @p0', () => {
  test('GET /products returns valid pagination and product fields', async ({
    apiClient,
  }) => {
    const response = await apiClient.getProducts({ page: 1 });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');

    const body = (await response.json()) as PaginatedResponse<Product>;
    expect(body.current_page).toBe(1);
    expect(body.per_page).toBeGreaterThan(0);
    expect(body.total).toBeGreaterThanOrEqual(body.data.length);
    expect(body.data.length).toBeGreaterThan(0);

    for (const product of body.data) {
      expect(typeof product.id).toBe('string');
      expect(product.id.length).toBeGreaterThan(0);
      expect(typeof product.name).toBe('string');
      expect(product.name.trim().length).toBeGreaterThan(0);
      expect(typeof product.price).toBe('number');
      expect(product.price).toBeGreaterThanOrEqual(0);
    }
  });

  test('GET /products/{id} returns 404 for an unknown product', async ({
    apiClient,
  }) => {
    const response = await apiClient.getProductById('00000000000000000000000000');
    expect(response.status()).toBe(404);
  });
});
