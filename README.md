# Toolshop QA Automation Suite (Playwright + TypeScript)

[![Playwright QA Suite](https://github.com/jesusdiazr/toolshop-playwright-ts-qa/actions/workflows/playwright.yml/badge.svg)](https://github.com/jesusdiazr/toolshop-playwright-ts-qa/actions/workflows/playwright.yml)

This repository is a Playwright + TypeScript test suite covering the Web UI, REST API, and invoice PDF downloads for [Practice Software Testing (Toolshop)](https://practicesoftwaretesting.com) (`https://api.practicesoftwaretesting.com`).

The goal is to keep the suite small, practical, and reliable: focus on high-risk flows (catalog search, cart pricing, auth, and API contracts), run across Chromium and WebKit, avoid flaky waits or weak assertions, and document real test runs and bug triage.

## What's Covered

- **Catalog search (`tests/ui/catalog-search.spec.ts`):** Searches in the UI and checks the rendered product names match the live search API exactly, plus the empty-state message for a non-existent SKU.
- **Cart math (`tests/ui/cart-calculations.spec.ts`):** Picks two in-stock items dynamically from `GET /products`, adds them from the product page (one with quantity 2), and checks line subtotals and the cart total in integer cents. Editing quantities inside the cart is not covered yet.
- **Auth flows (`tests/ui/auth-flows.spec.ts`):** Registers a fresh user per test via `POST /users/register` so valid login and wrong-password checks never lock shared demo accounts.
- **REST API checks (`tests/api/products-api.spec.ts`, `tests/api/auth-and-invoices.spec.ts`):** Checks product pagination and fields, `404` on unknown IDs, `401` on unauthenticated `/invoices`, invoice line items adding up to the total, `%PDF-` headers on downloaded PDFs, and that one user cannot read another user's invoice.
- **QA docs (`docs/`):** Includes a [Test Plan](docs/TEST_PLAN.md) and a [QA Report](docs/QA_RELEASE_REPORT.md) with triage notes from both clean and buggy runs.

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

The default local run uses the public Practice Software Testing site and requires no Docker.

### Running Locally Against Docker (1:1 CI Parity)

To run against the same Toolshop `sprint5` stack used by GitHub Actions, clone the upstream application, start its production Compose stack, seed the database, and generate the invoice PDFs. Run the queue worker once so generated PDFs are written to disk:

```bash
# macOS / Linux
git clone [https://github.com/testsmith-io/practice-software-testing.git](https://github.com/testsmith-io/practice-software-testing.git) /tmp/toolshop
cd /tmp/toolshop
export SPRINT=sprint5
docker compose -f docker-compose.prod.yml up --pull missing -d

# Wait for MariaDB, then initialize the database and PDFs
until docker compose -f docker-compose.prod.yml exec -T mariadb mysqladmin ping -h localhost -u root -proot --silent; do sleep 2; done
docker compose -f docker-compose.prod.yml exec -T laravel-api php artisan migrate:fresh --seed
docker compose -f docker-compose.prod.yml exec -T laravel-api php artisan invoice:generate
docker compose -f docker-compose.prod.yml exec -T laravel-api php artisan queue:work --stop-when-empty --tries=1

# From the QA suite repository
cd /path/to/toolshop-playwright-ts-qa
BASE_URL=http://localhost:4200 API_URL=http://localhost:8091 npm test
```

On Windows, run the equivalent setup in PowerShell:

```powershell
git clone [https://github.com/testsmith-io/practice-software-testing.git](https://github.com/testsmith-io/practice-software-testing.git) C:\temp\toolshop
Set-Location C:\temp\toolshop
$env:SPRINT='sprint5'
docker compose -f docker-compose.prod.yml up --pull missing -d

$dbReady = $false
for ($i = 0; $i -lt 90; $i++) {
  docker compose -f docker-compose.prod.yml exec -T mariadb mysqladmin ping -h localhost -u root -proot --silent
  if ($LASTEXITCODE -eq 0) { $dbReady = $true; break }
  Start-Sleep -Seconds 2
}
if (-not $dbReady) { throw 'MariaDB did not become ready.' }

docker compose -f docker-compose.prod.yml exec -T laravel-api php artisan migrate:fresh --seed
docker compose -f docker-compose.prod.yml exec -T laravel-api php artisan invoice:generate
docker compose -f docker-compose.prod.yml exec -T laravel-api php artisan queue:work --stop-when-empty --tries=1

# From the QA suite repository
Set-Location C:\path\to\toolshop-playwright-ts-qa
$env:BASE_URL='http://localhost:4200'
$env:API_URL='http://localhost:8091'
npm test
```

Alternatively, copy `.env.example` to `.env`, comment out the public URL defaults, and uncomment the Docker URL values; `dotenv` loads those values for `npm test`.

### Running Against the Buggy Environment

To run the suite against Toolshop's intentionally buggy deployment and inspect the failure screenshots and traces:

```bash
# macOS / Linux
BASE_URL=[https://with-bugs.practicesoftwaretesting.com](https://with-bugs.practicesoftwaretesting.com) \
API_URL=[https://api-with-bugs.practicesoftwaretesting.com](https://api-with-bugs.practicesoftwaretesting.com) \
npm test
```

```powershell
# Windows PowerShell
$env:BASE_URL='[https://with-bugs.practicesoftwaretesting.com](https://with-bugs.practicesoftwaretesting.com)'; $env:API_URL='[https://api-with-bugs.practicesoftwaretesting.com](https://api-with-bugs.practicesoftwaretesting.com)'; npm test
```

### CI Pipeline

GitHub Actions runs against Toolshop's official `sprint5` Docker stack instead of the public demo endpoints. This avoids Cloudflare bot-check screens on GitHub runner datacenter IPs and flaky runs from shared public demo accounts getting locked.

## Design Notes

1. **`data-test` locators, no XPath:** `playwright.config.ts` sets `testIdAttribute: 'data-test'`, so Page Objects use `getByTestId()` and `getByRole()` wherever the app provides them. Two CSS selectors remain (`tbody tr` for cart rows and `a[data-test^="product-"]` for product cards) because those elements have no single test id.
2. **No `networkidle` or `waitForTimeout`:** Toolshop keeps background requests open, so tests load with `domcontentloaded` and sync on `waitForResponse()`, URL changes, `expect.poll()`, and visible elements.
3. **Isolated test users:** Shared demo accounts lock after 3 bad logins (`HTTP 423`). Creating a fresh user through the API (`createTestUser`) keeps auth tests independent.
4. **Integer-cent math:** Prices are converted to integer cents (`src/utils/currency.ts`) before comparing totals, avoiding floating-point rounding bugs.
5. **Skips only for outside causes:** Public-site invoice tests may skip when the shared demo account is locked (`HTTP 423`), no seeded invoices exist, or no generated PDF exists. Docker CI seeds its own account and processes the invoice queue before tests, so these conditions should not skip there.

## AI-Assisted Authoring & Human Review Log

AI tools helped scaffold the project and write tests. The bugs below were caught by running the suite against the live app and auditing the generated code, then fixed:

- **Search used `QUERY`, not `GET` (`src/pages/home.page.ts`):** Toolshop v2.5 sends an HTTP `QUERY` request to `/products/search`, which caused `waitForResponse` timeouts. `HomePage.search()` now matches `GET` or `QUERY` and waits for the `Searched for: <term>` heading.
- **Cart row collision (`tests/ui/cart-calculations.spec.ts`):** With `"Combination Pliers"` and `"Pliers"` in the same cart, `.includes("Pliers")` matched the wrong row. Rows are now matched by exact title.
- **PDF route takes `invoice_number` (`src/utils/api.client.ts`):** The PDF download was returning `404` and the test skipped silently. The route needs the invoice number (for example `INV-2026000007`), not the internal ID.
- **Invoice math check never ran (`tests/api/auth-and-invoices.spec.ts`):** The first version read `invoice_items`, but the API returns `invoicelines`, so the `if` around the check was always skipped and the test passed without checking anything. It now reads `invoicelines`, asserts there is at least one line, and compares the sum in cents to the total. I confirmed this against all 15 seeded invoices.
- **Search check was too weak (`tests/ui/catalog-search.spec.ts`):** It only compared counts and a keyword. It now compares the sorted product names from the UI with the API response.
- **Invoice math and PDF are separate tests:** A missing PDF used to skip the math check too. They are now independent.
- **PDF generation and IDOR false pass:** Docker's production stack does not run a Laravel queue worker, so generated invoices could lack PDF files and make the cross-user download check pass on `404` without testing authorization. CI now runs `queue:work --stop-when-empty`, and the authorization test requires a `COMPLETED` PDF before making its cross-user request. With a real PDF, both public and Docker `sprint5` return `200` to another customer; the test keeps its strict `403`/`404` assertion and marks this known horizontal IDOR as an expected failure.
