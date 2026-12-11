import { test, expect } from '@fixtures/test.fixtures';
import {
  Invoice,
  LoginResponse,
  PaginatedResponse,
  PdfStatus,
  ToolshopApiClient,
} from '@utils/api.client';
import { dollarsToCents } from '@utils/currency';

// Logs in as the seeded demo customer and returns the access token.
// The shared demo account can get locked (HTTP 423) by other traffic, so we skip in that case.
async function loginAsDemoCustomer(apiClient: ToolshopApiClient): Promise<string> {
  const email = process.env.DEMO_USER_EMAIL ?? 'customer@practicesoftwaretesting.com';
  const password = process.env.DEMO_USER_PASSWORD ?? 'welcome01';

  const loginResp = await apiClient.login(email, password);
  test.skip(
    loginResp.status() === 423,
    `Shared demo account (${email}) is temporarily locked (HTTP 423) on the public instance.`
  );
  expect(loginResp.status()).toBe(200);

  const { access_token } = (await loginResp.json()) as LoginResponse;
  return access_token;
}

async function getDemoInvoices(apiClient: ToolshopApiClient, token: string): Promise<Invoice[]> {
  const listResp = await apiClient.getInvoices(token);
  expect(listResp.status()).toBe(200);
  const list = (await listResp.json()) as PaginatedResponse<Invoice>;
  return list.data;
}

async function findReadyInvoiceNumber(
  apiClient: ToolshopApiClient,
  invoices: Invoice[],
  token: string
): Promise<string> {
  for (const invoice of invoices) {
    const statusResp = await apiClient.getInvoicePdfStatus(invoice.invoice_number, token);
    if (statusResp.status() !== 200) {
      continue;
    }

    const { status } = (await statusResp.json()) as PdfStatus;
    if (status === 'COMPLETED') {
      return invoice.invoice_number;
    }
  }

  return '';
}

test.describe('Auth and Invoices API @api', () => {
  test('GET /invoices returns 401 without a token @p0', async ({ apiClient }) => {
    const response = await apiClient.getInvoices();
    expect(response.status()).toBe(401);
  });

  test('new user can log in for a JWT and read their empty invoice list @p0', async ({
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

  test('invoice line items add up to the invoice total @p1', async ({ apiClient }) => {
    const token = await loginAsDemoCustomer(apiClient);
    const invoices = await getDemoInvoices(apiClient, token);
    const sampleInvoice = invoices.find((inv) => inv.total > 0);
    if (!sampleInvoice) {
      test.skip(true, 'No non-zero seeded invoices found on the public instance.');
      return;
    }

    const detailResp = await apiClient.getInvoiceById(sampleInvoice.id, token);
    expect(detailResp.status()).toBe(200);
    const detail = (await detailResp.json()) as Invoice;

    // The API returns line items as `invoicelines`
    const lines = detail.invoicelines ?? [];
    expect(lines.length, `Invoice ${detail.invoice_number} should have line items`).toBeGreaterThan(0);

    const computedSumCents = lines.reduce(
      (sum, line) => sum + dollarsToCents(line.unit_price) * line.quantity,
      0
    );
    expect(
      computedSumCents,
      `Invoice ${detail.invoice_number} line items should add up to the invoice total`
    ).toBe(dollarsToCents(detail.total));
  });

  test('a ready invoice PDF downloads as a valid PDF file @p1', async ({ apiClient }) => {
    const token = await loginAsDemoCustomer(apiClient);
    const invoices = await getDemoInvoices(apiClient, token);
    const readyInvoiceNumber = await findReadyInvoiceNumber(apiClient, invoices, token);
    test.skip(
      readyInvoiceNumber === '',
      'No seeded invoice has a generated PDF yet.'
    );

    const pdfResp = await apiClient.downloadInvoicePdf(readyInvoiceNumber, token);
    expect(pdfResp.status()).toBe(200);
    expect(pdfResp.headers()['content-type']).toContain('application/pdf');

    const pdfBuffer = await pdfResp.body();
    expect(pdfBuffer.byteLength).toBeGreaterThan(500);
    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  test("another user cannot read a customer's invoice details @p0", async ({
    apiClient,
    disposableUser,
  }) => {
    const customerToken = await loginAsDemoCustomer(apiClient);
    const customerInvoices = await getDemoInvoices(apiClient, customerToken);
    test.skip(customerInvoices.length === 0, 'No seeded invoices found on the public instance.');

    const otherLogin = await apiClient.login(disposableUser.email, disposableUser.password);
    const { access_token: otherToken } = (await otherLogin.json()) as LoginResponse;

    const response = await apiClient.getInvoiceById(customerInvoices[0].id, otherToken);
    expect([403, 404]).toContain(response.status());
  });

  test("another user cannot download a customer's invoice PDF (known defect on public API) @p0", async ({
    apiClient,
    disposableUser,
  }) => {
    const customerToken = await loginAsDemoCustomer(apiClient);
    const customerInvoices = await getDemoInvoices(apiClient, customerToken);
    const readyInvoiceNumber = await findReadyInvoiceNumber(
      apiClient,
      customerInvoices,
      customerToken
    );
    test.skip(
      readyInvoiceNumber === '',
      'No seeded invoice has a generated PDF; authorization cannot be checked without a real PDF.'
    );
    const apiHostname = new URL(
      process.env.API_URL ?? 'https://api.practicesoftwaretesting.com'
    ).hostname;
    if (apiHostname === 'api.practicesoftwaretesting.com') {
      test.fail(
        true,
        'Known defect (horizontal IDOR): any logged-in user can download another customer invoice PDF (HTTP 200).'
      );
    }

    const otherLogin = await apiClient.login(disposableUser.email, disposableUser.password);
    const { access_token: otherToken } = (await otherLogin.json()) as LoginResponse;

    const response = await apiClient.downloadInvoicePdf(readyInvoiceNumber, otherToken);
    expect([403, 404]).toContain(response.status());
  });
});
