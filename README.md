# Toolshop QA Automation Suite (Playwright + TypeScript)

This repository is a Playwright + TypeScript test suite covering the Web UI, REST API, and invoice PDF downloads for [Practice Software Testing (Toolshop)](https://practicesoftwaretesting.com) (`https://api.practicesoftwaretesting.com`).

The goal is to keep the suite small, practical, and reliable: focus on high-risk flows (catalog search, cart pricing, auth, and API contracts), run across Chromium and WebKit, avoid flaky waits or weak assertions, and document real test runs and bug triage.

## What's Covered
- **Catalog search (`tests/ui/catalog-search.spec.ts`):** Compares UI search results against the live search API and checks the empty-state message for non-existent SKUs.
- **Cart math (`tests/ui/cart-calculations.spec.ts`):** Picks two in-stock items dynamically from `GET /products`, updates quantities through the UI, and checks line subtotals and the cart total in integer cents.
- **Auth flows (`tests/ui/auth-flows.spec.ts`):** Registers a fresh user per test via `POST /users/register` so valid login and wrong-password checks never lock shared demo accounts.
- **REST API checks (`tests/api/products-api.spec.ts`, `tests/api/auth-and-invoices.spec.ts`):** Checks product pagination and fields, `404` on unknown IDs, `401` on unauthenticated `/invoices`, invoice total math, and `%PDF-` binary headers.
- **QA docs (`docs/`):** Includes a [Test Plan](docs/TEST_PLAN.md) and a [Post-Release QA Report](docs/QA_RELEASE_REPORT.md) with triage notes from both clean and buggy runs.

## Quickstart

```bash
# Install dependencies
npm install

# Install Chromium and WebKit
npx playwright install chromium webkit

# Run strict TypeScript check
npm run typecheck

# Run the full suite (API + Chromium + WebKit)
npm test

# Open the HTML report and traces
npm run report
```

### Running Against the Buggy Environment
To run the suite against Toolshop's intentionally buggy deployment and inspect the failure screenshots and traces:

```bash
# macOS / Linux
BASE_URL=https://with-bugs.practicesoftwaretesting.com \
API_URL=https://api-with-bugs.practicesoftwaretesting.com \
npm test
```

```powershell
# Windows PowerShell
$env:BASE_URL='https://with-bugs.practicesoftwaretesting.com'; $env:API_URL='https://api-with-bugs.practicesoftwaretesting.com'; npm test
```

## Design Notes
1. **`data-test` locators, no XPath:** `playwright.config.ts` sets `testIdAttribute: 'data-test'`, so Page Objects stick to `getByTestId()` and `getByRole()`.
2. **No `networkidle` or `waitForTimeout`:** Toolshop keeps background requests open, so tests load with `domcontentloaded` and sync on `waitForResponse()`, URL changes, and visible elements.
3. **Isolated test users:** Shared demo accounts lock after 3 bad logins (`HTTP 423`). Creating a fresh user through the API (`createTestUser`) keeps auth tests independent.
4. **Integer-cent math:** Prices are converted to integer cents (`src/utils/currency.ts`) before comparing totals, avoiding floating-point rounding bugs.

## Notes from Live Verification
AI tools helped scaffold the initial project structure, and every file was reviewed and debugged against the live app:

- **Fixed `QUERY` search sync (`src/pages/home.page.ts`):** The live Toolshop v2.5 frontend sends an HTTP `QUERY` request (not `GET`) to `/products/search`, which caused `waitForResponse` timeouts on Chromium and WebKit. Updated `HomePage.search()` to match `GET` or `QUERY` (still ignoring CORS `OPTIONS`) and wait for the `Searched for: <term>` heading before reading product cards.
- **Fixed cart row substring collision (`tests/ui/cart-calculations.spec.ts`):** When `"Combination Pliers"` and `"Pliers"` were both in the cart, `.includes("Pliers")` matched the first row instead of the second. Switched to exact title matching (`item.title === ...`).
- **Tightened assertions and waits:** Replaced generic visibility checks and `networkidle` waits with API-to-UI comparisons, integer-cent math, and web-first assertions.
- **Fixed invoice PDF path parameter (`src/utils/api.client.ts`, `tests/api/auth-and-invoices.spec.ts`):** The PDF test was skipping with HTTP `404` because `GET /invoices/{invoiceId}` takes the internal ID while `GET /invoices/{invoice_number}/download-pdf` requires `invoice_number` (e.g. `INV-2026000007`). Verified against the live OpenAPI spec and updated `downloadInvoicePdf()` to take `invoiceNumber`, turning the run into a clean 15/15 pass.
- **Narrow skips on shared sandbox dependencies:** Only skips when the shared public demo account is locked (`HTTP 423`) or the sandbox PDF worker returns `HTTP 503`. A `404` or bad response fails loudly.
