import { test as base, expect } from '@playwright/test';
import { HomePage } from '@pages/home.page';
import { ProductPage } from '@pages/product.page';
import { CartPage } from '@pages/cart.page';
import { LoginPage } from '@pages/login.page';
import { ToolshopApiClient } from '@utils/api.client';
import { createTestUser, RegisterUserPayload } from '@utils/user.factory';

interface TestFixtures {
  homePage: HomePage;
  productPage: ProductPage;
  cartPage: CartPage;
  loginPage: LoginPage;
  apiClient: ToolshopApiClient;
  disposableUser: RegisterUserPayload;
}

export const test = base.extend<TestFixtures>({
  homePage: async ({ page }, use) => {
    await use(new HomePage(page));
  },
  productPage: async ({ page }, use) => {
    await use(new ProductPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  apiClient: async ({ request }, use) => {
    await use(new ToolshopApiClient(request));
  },
  // Register a fresh user via API so auth tests never hit shared-account lockouts
  disposableUser: async ({ apiClient }, use) => {
    const user = createTestUser('pw-ts');
    const response = await apiClient.registerUser(user);
    expect(
      response.status(),
      `User registration should return 201, got ${response.status()}: ${await response.text()}`
    ).toBe(201);
    await use(user);
  },
});

export { expect };
