import { expect, Locator, Page } from '@playwright/test';

export class LoginPage {
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly loginError: Locator;
  readonly navUserMenu: Locator;

  constructor(private readonly page: Page) {
    this.emailInput = page.getByTestId('email');
    this.passwordInput = page.getByTestId('password');
    this.submitButton = page.getByTestId('login-submit');
    this.loginError = page.getByTestId('login-error');
    this.navUserMenu = page.getByTestId('nav-menu');
  }

  async goto(): Promise<void> {
    await this.page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await expect(this.emailInput).toBeVisible();
  }

  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async loginAndVerifyAccount(email: string, password: string, expectedDisplayName: string): Promise<void> {
    await this.login(email, password);
    // Wait for redirect to /account before checking the user menu
    await expect(this.page).toHaveURL(/\/account/);
    await expect(this.navUserMenu).toContainText(expectedDisplayName);
  }
}
