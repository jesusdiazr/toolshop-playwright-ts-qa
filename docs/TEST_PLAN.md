# Risk-Based Test Plan (Toolshop Web & REST API)

## 1. Objective & Strategy

Cover the highest-risk shopping and auth flows on **Practice Software Testing (Toolshop)** (`practicesoftwaretesting.com` / `api.practicesoftwaretesting.com`) across Chromium and WebKit, pairing fast REST API checks with focused UI tests.

Coverage is prioritized by user impact and likelihood of breaking:

| Priority | Feature Area | Risk if Broken | Automated Coverage | Target Layer |
| --- | --- | --- | --- | --- |
| **P0** | Cart & Price Calculations | Customers charged wrong totals; UI and API prices out of sync | Two products added from the product page (one with quantity 2); line subtotals and cart total compared against `GET /products` | UI + API |
| **P0** | Product Search & Catalog | Customers cannot find items or see stale results | UI product names compared with the search API response + empty-state check | UI + API |
| **P0** | Authentication & Access Control | Valid users blocked from logging in; private invoices exposed | Fresh API-registered user login, wrong-password error check, HTTP 401 guard, cross-user invoice access checks | UI + API |
| **P0** | Products API Contract | Storefront breaks on bad payload types or missing pagination | Field type checks, pagination fields and totals, HTTP 404 on unknown IDs | API |
| **P1** | Invoices & PDF Downloads | Billing mismatches or broken PDF files | Line-item sum vs. invoice total (`invoicelines`) + `%PDF-` header and file size check on a ready PDF | API |

## 2. Test Data & Isolation Rules

- **No shared accounts for login/negative flows:** Toolshop locks accounts after 3 failed logins (`HTTP 423`). Auth tests register a fresh user via `POST /users/register` (`src/utils/user.factory.ts`).
- **Dynamic product selection:** Cart tests fetch `GET /products` at runtime and pick in-stock, non-rental items instead of hardcoding product IDs that break on database resets.
- **Integer-cent math:** Monetary comparisons convert prices to integer cents (`src/utils/currency.ts`) to avoid floating-point rounding errors.

## 3. Evidence Policy

Tests only pass when real behavior is verified:

- Every test checks actual state (exact totals, HTTP status and payload shape, URL changes and rendered text), not just whether a page loaded.
- Failure screenshots, Playwright traces, and videos are saved automatically (`test-results/`) and uploaded as CI artifacts.
