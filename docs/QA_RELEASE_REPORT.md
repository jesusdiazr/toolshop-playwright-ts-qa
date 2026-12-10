# Post-Release QA Report

- **Release / Target Environment:** `https://practicesoftwaretesting.com` (v2.5) & `https://api.practicesoftwaretesting.com` (clean target); defect-discovery pass run against `https://with-bugs.practicesoftwaretesting.com` & `https://api-with-bugs.practicesoftwaretesting.com`
- **Test Date:** `2026-12-10`
- **Executed By:** Jesús
- **Browsers / Layers Covered:** Desktop Chromium, Desktop WebKit (Safari), REST API (`APIRequestContext`)

## 1. Execution Summary (Clean Target, `npm test`, 40.6s, local run)

| Project | Total | Passed | Failed | Skipped | Notes |
| --- | --- | --- | --- | --- | --- |
| `api` | 8 | 8 | 0 | 0 | Products contract, `404` check, `401` guard, JWT login, invoice line items vs total, PDF download, cross-user invoice detail check, and 1 known defect (expected failure, see Triage #5) |
| `chromium` | 5 | 5 | 0 | 0 | Catalog search parity, empty-state search, multi-item cart math, isolated auth flows |
| `webkit` | 5 | 5 | 0 | 0 | Same 5 UI tests on Safari's engine |
| **Total** | **18** | **18** | **0** | **0** | 13 distinct tests; `npm run typecheck` passed with 0 errors |

**Status:** All tests pass locally against the clean target. The first GitHub Actions run failed before these fixes, and I could not read its log without signing in. The CI workflow now uses the `github` reporter so failures show up as public annotations on the run page. I will not call this release-ready until CI is green.

**Caveat:** The first version of the invoice math check never ran (it read `invoice_items` but the API returns `invoicelines`). That is fixed and now verified against all 15 seeded invoices.

## 2. Failure Triage Log (Product Bug vs. Test/Env Issue)

Examples of how failures were investigated and classified before filing bugs:

| Incident | Observed Failure | Classification | Root Cause & Action Taken |
| --- | --- | --- | --- |
| **Triage #1** | Login test failed with `HTTP 423 Account Locked` on shared `customer@practicesoftwaretesting.com` | **Test Data / Env Issue** (Not a product bug) | Shared public demo account hit the 3-attempt lockout from external traffic. Replaced shared account with a per-test API user factory (`POST /users/register`) in `src/fixtures/test.fixtures.ts`. |
| **Triage #2** | Search tests timed out at 15s waiting for `GET /products/search`; cart test read qty `2` instead of `1` for `"Pliers"`; invoice PDF download returned `404` | **Test Code Issues** (Sync, row-matching, and API param bugs) | Trace and OpenAPI inspection showed: (1) Toolshop v2.5 sends HTTP `QUERY` for `/products/search`, (2) `.includes("Pliers")` matched `"Combination Pliers"` first, and (3) `/invoices/{invoice_number}/download-pdf` takes `invoice_number` rather than `id`. Fixed all three. |
| **Triage #3** | On `with-bugs`, searching for `non-existent-sku-xyz-99999` failed `expect(homePage.productCards).toHaveCount(0)` on both Chromium and WebKit (Received: `3`) | **Real Product Defect** (UI / Search logic) | **Repro:** Open `https://with-bugs.practicesoftwaretesting.com` and search `non-existent-sku-xyz-99999`. **Expected:** `0` product cards and visible empty-state message (`data-test="no-results"`). **Actual:** Page shows `"3 products found for 'non-existent-sku-xyz-99999'"` and renders 3 unrelated items (`Pliers`, `Slip Joint Pliers` with a broken image, and `Mini Screwdriver`). **Evidence:** [with-bugs-empty-search.png](evidence/with-bugs-empty-search.png). |
| **Triage #4** | On `api-with-bugs`, `GET /invoices` without an `Authorization` header failed `expect(response.status()).toBe(401)` (Received: `200`) | **Real Product Defect** (P0 API Security / Broken Access Control) | **Repro:** `curl -i https://api-with-bugs.practicesoftwaretesting.com/invoices`. **Expected:** `HTTP 401 Unauthorized`. **Actual:** Returned `HTTP 200 OK`, exposing protected invoice data without authentication. |

### Visual Evidence (Triage #3)
![Empty-state search bug on with-bugs showing 3 unrelated products](evidence/with-bugs-empty-search.png)

| Incident | Observed Failure | Classification | Root Cause & Action Taken |
| --- | --- | --- | --- |
| **Triage #5** | On the **clean** site, a freshly registered user could download another customer's invoice PDF: `GET /invoices/INV-20260000043/download-pdf` with the other user's token returned `200`, `application/pdf`, valid `%PDF-` header | **Likely Real Product Defect** (Broken access control, needs confirmation with the maintainers) | `GET /invoices/{id}` correctly returns `404` for a non-owner, and no token returns `401`, so only the PDF route skips the ownership check. Covered by an expected-failure test (`test.fail`) that will start failing once the bug is fixed. |
| **Triage #6** | Test run on the CI runner failed in the test step (log not readable without signing in) | **Unknown** | Switched CI to the `github` reporter so the next failure is readable from the run page, and split the invoice math and PDF checks so one cannot hide the other. |

### Other things noticed on `with-bugs` (not yet turned into tests)
- UI text typos in the screenshot: "Sorth" instead of "Sort", "Serch" instead of "Search", "Contakt" instead of "Contact", plus broken logo and search icon images.
- `GET /products` returns numeric `id` values where the clean API returns strings.
- `POST /users/register` returned `422` for the same payload that works on the clean API (it asked for a flat `address` string, `city` and `country`). This may be a deliberate contract change, so it needs checking before calling it a bug.

## 3. Known Risks & Next Steps

- Invoice PDFs on the public sandbox are wiped and regenerated on a schedule, so the PDF test looks for an invoice whose PDF status is `COMPLETED` and skips (with a clear reason) only if none is ready. The invoice math check does not depend on PDFs.
- The shared demo account can be locked by other traffic (`HTTP 423`); affected tests skip with a clear reason.
- Next steps: add a cart edit/remove test, a checkout-to-invoice flow, and schema validation of API responses (for example Zod) instead of `as` casts.
