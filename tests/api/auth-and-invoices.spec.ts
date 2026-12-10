import { test, expect } from '@fixtures/test.fixtures';
import { Invoice, LoginResponse, PaginatedResponse } from '@utils/api.client';
import { dollarsToCents } from '@utils/currency';

test.describe('Auth and Invoices API @api @p1', () => {
  test('GET /invoices returns 401 without a token', async ({
    apiClient,
  }) => {
    const response = await apiClient.getInvoices();
    expect(response.status()).toBe(401);
  });

  test('new user can log in for a JWT and read their empty invoice list', async ({
    apiClient,
    disposableUser,
  }) => {
    const loginResp = await apiClient.login(disposableUser.email, disposableUser.password);
    expect(loginResp.status()).toBe(200);

    const auth = (await loginResp.json()) as LoginResponse;
    expect(auth.access_token).toBeTruthy();
    expect(auth.token_type.toLowerCase()).toBe('bearer');
    expect(auth.expires_in).toBeGreaterThan(0);

    const invoicesResp = await apiClient.getInvoices(auth.access_token);
    expect(invoicesResp.status()).toBe(200);

    const invoices = (await invoicesResp.json()) as PaginatedResponse<Invoice>;
    expect(Array.isArray(invoices.data)).toBe(true);
    // New account should not have any past invoices
    expect(invoices.data).toHaveLength(0);
  });

  test('seeded customer invoice totals match line items and return a valid PDF', async ({
    apiClient,
  }) => {
    const email = process.env.DEMO_USER_EMAIL ?? 'customer@practicesoftwaretesting.com';
    const password = process.env.DEMO_USER_PASSWORD ?? 'welcome01';

    const loginResp = await apiClient.login(email, password);

    // Public demo accounts are shared and can get locked (HTTP 423) by other traffic.
    // Skip explicitly instead of hiding the issue as a pass.
    test.skip(
      loginResp.status() === 423,
      `Shared demo account (${email}) is temporarily locked (HTTP 423) on the public instance.`
    );
    expect(loginResp.status()).toBe(200);

    const { access_token } = (await loginResp.json()) as LoginResponse;
    const listResp = await apiClient.getInvoices(access_token);
    expect(listResp.status()).toBe(200);

    const invoiceList = (await listResp.json()) as PaginatedResponse<Invoice>;
    const sampleInvoice = invoiceList.data.find((inv) => inv.total > 0);
    test.skip(
      !sampleInvoice,
      'No non-zero seeded invoices found on the public instance after reset.'
    );

    // Check that invoice line items add up to the stored total
    const detailResp = await apiClient.getInvoiceById(sampleInvoice!.id, access_token);
    expect(detailResp.status()).toBe(200);
    const detail = (await detailResp.json()) as Invoice;

    expect(detail.invoice_number).toBeTruthy();
    expect(detail.total).toBeGreaterThan(0);

    if (detail.invoice_items && detail.invoice_items.length > 0) {
      const computedSumCents = detail.invoice_items.reduce(
        (acc, item) => acc + dollarsToCents(item.unit_price) * item.quantity,
        0
      );
      expect(
        computedSumCents,
        `Invoice ${detail.invoice_number} line items should add up to the invoice total`
      ).toBe(dollarsToCents(detail.total));
    }

    // Check that the downloaded PDF has a valid %PDF- header and non-empty body
    const pdfResp = await apiClient.downloadInvoicePdf(detail.invoice_number, access_token);
    test.skip(
      pdfResp.status() === 503,
      'Invoice PDF worker is temporarily unavailable on the public sandbox (HTTP 503).'
    );
    expect(pdfResp.status()).toBe(200);
    expect(pdfResp.headers()['content-type']).toContain('application/pdf');

    const pdfBuffer = await pdfResp.body();
    expect(pdfBuffer.byteLength).toBeGreaterThan(500);
    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
