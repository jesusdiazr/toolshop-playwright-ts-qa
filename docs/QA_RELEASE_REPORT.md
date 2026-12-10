# Post-Release QA Report

- **Release / Target Environment:** `https://practicesoftwaretesting.com` (v2.5) & `https://api.practicesoftwaretesting.com` (clean target); defect-discovery pass run against `https://with-bugs.practicesoftwaretesting.com` & `https://api-with-bugs.practicesoftwaretesting.com`
- **Test Date:** `2026-12-10`
- **Executed By:** Jesús
- **Browsers / Layers Covered:** Desktop Chromium, Desktop WebKit (Safari), REST API (`APIRequestContext`)

## 1. Execution Summary (Clean Target, `npm test`, 33.4s)

| Project | Total | Passed | Failed | Skipped | Notes |
| --- | --- | --- | --- | --- | --- |
| `api` | 5 | 5 | 0 | 0 | Products contract, `404` check, `401` guard, new-user JWT/invoices, and seeded invoice total math + `%PDF-` binary verification all passed |
| `chromium` | 5 | 5 | 0 | 0 | Catalog search parity, empty-state search, multi-item cart math, isolated auth flows |
| `webkit` | 5 | 5 | 0 | 0 | Full cross-browser Safari engine run (5/5 passed) |
| **Total** | **15** | **15** | **0** | **0** | `npm run typecheck` passed with 0 errors |

**Release Recommendation:** **Go.** All 15 P0/P1 API and cross-browser UI tests passed across REST API, Chromium, and WebKit with zero product defects.

## 2. Failure Triage Log (Product Bug vs. Test/Env Issue)

Examples of how failures were investigated and classified before filing bugs:

| Incident | Observed Failure | Classification | Root Cause & Action Taken |
| --- | --- | --- | --- |
| **Triage #1** | Login test failed with `HTTP 423 Account Locked` on shared `customer@practicesoftwaretesting.com` | **Test Data / Env Issue** (Not a product bug) | Shared public demo account hit the 3-attempt lockout from external traffic. Replaced shared account with a per-test API user factory (`POST /users/register`) in `src/fixtures/test.fixtures.ts`. |
| **Triage #2** | Search tests timed out at 15s waiting for `GET /products/search`; cart test read qty `2` instead of `1` for `"Pliers"`; invoice PDF download returned `404` | **Test Code Issues** (Sync, row-matching, and API param bugs) | Trace and OpenAPI inspection showed: (1) Toolshop v2.5 sends HTTP `QUERY` for `/products/search`, (2) `.includes("Pliers")` matched `"Combination Pliers"` first, and (3) `/invoices/{invoice_number}/download-pdf` takes `invoice_number` rather than `id`. Fixed all three, bringing the clean run to 15/15 passed. |
| **Triage #3** | On `with-bugs`, searching for `non-existent-sku-xyz-99999` failed `expect(homePage.productCards).toHaveCount(0)` on both Chromium and WebKit (Received: `3`) | **Real Product Defect** (UI / Search logic) | **Repro:** Open `https://with-bugs.practicesoftwaretesting.com` and search `non-existent-sku-xyz-99999`. **Expected:** `0` product cards and visible empty-state message (`data-test="no-results"`). **Actual:** Page shows `"3 products found for 'non-existent-sku-xyz-99999'"` and renders 3 unrelated items (`Pliers`, `Slip Joint Pliers` with a broken image, and `Mini Screwdriver`). **Evidence:** [with-bugs-empty-search.png](evidence/with-bugs-empty-search.png). |
| **Triage #4** | On `api-with-bugs`, `GET /invoices` without an `Authorization` header failed `expect(response.status()).toBe(401)` (Received: `200`) | **Real Product Defect** (P0 API Security / Broken Access Control) | **Repro:** `curl -i https://api-with-bugs.practicesoftwaretesting.com/invoices`. **Expected:** `HTTP 401 Unauthorized`. **Actual:** Returned `HTTP 200 OK`, exposing protected invoice data without authentication. |

### Visual Evidence (Triage #3)
![Empty-state search bug on with-bugs showing 3 unrelated products](evidence/with-bugs-empty-search.png)

## 3. Known Risks & Next Steps

- Invoice PDFs on the public sandbox depend on a shared background worker; the PDF test only skips on external sandbox outages (`HTTP 423` demo lockout or `HTTP 503` worker unavailable) and fails loudly on `404` or bad payloads.
- Next sprint: add mobile viewport profiles (iPhone / Pixel) and full checkout payment confirmation against a local Dockerized instance so we can test order creation cleanly.
