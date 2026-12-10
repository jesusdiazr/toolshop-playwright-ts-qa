import { test, expect } from '@fixtures/test.fixtures';

test.describe('Authentication @p0', () => {
  test('registered user can log in and reach the account page', async ({
    loginPage,
    disposableUser,
  }) => {
    await loginPage.goto();
    await loginPage.loginAndVerifyAccount(
      disposableUser.email,
      disposableUser.password,
      `${disposableUser.first_name} ${disposableUser.last_name}`
    );
  });

  test('shows an error message when logging in with a wrong password', async ({
    loginPage,
    disposableUser,
    page,
  }) => {
    await loginPage.goto();
    await loginPage.login(disposableUser.email, 'WrongPassword!999');

    await expect(loginPage.loginError).toBeVisible();
    await expect(loginPage.loginError).toContainText(/invalid email or password/i);
    await expect(page).toHaveURL(/\/auth\/login/);
  });
});
