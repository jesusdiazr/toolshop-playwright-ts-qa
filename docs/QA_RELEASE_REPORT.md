# Post-Release QA Report

- **Target Environments:** Public clean site (`https://practicesoftwaretesting.com` and `https://api.practicesoftwaretesting.com`); defect-discovery site (`https://with-bugs.practicesoftwaretesting.com` and `https://api-with-bugs.practicesoftwaretesting.com`); GitHub Actions Docker CI using the official Toolshop `sprint5` stack.
- **Test Dates:** `2026-12-10` local clean and `with-bugs` runs; `2026-12-11` Docker-backed GitHub Actions CI.
- **Executed By:** Jesús
- **Browsers / Layers Covered:** Desktop Chromium, Desktop WebKit (Safari), REST API (`APIRequestContext`)

## 1. Execution Summary

The local clean-target run on `2026-12-10` completed with 18 passed, 0 failed, and 0 skipped (API: 8; Chromium: 5; WebKit: 5). The Docker-backed CI run on `2026-12-11` uses seeded local data and processes invoice PDF jobs before tests, so the ready-PDF assertions run instead of skipping.

| Environment | Project | Total | Passed | Failed | Skipped | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Local clean, `npm test` | `api` | 8 | 8 | 0 | 0 | Includes invoice checks and expected-failure coverage for the known PDF authorization defect |
| Local clean, `npm test` | `chromium` | 5 | 5 | 0 | 0 | Catalog, cart, and authentication |
| Local clean, `npm test` | `webkit` | 5 | 5 | 0 | 0 | Same UI coverage on Safari's engine |
| Docker CI, `sprint5` | `api` | 8 | 8 | 0 | 0 | Ready PDF download runs; IDOR check is an expected failure |
| Docker CI, `sprint5` | `chromium` | 5 | 5 | 0 | 0 | Catalog, cart, and authentication |
| Docker CI, `sprint5` | `webkit` | 5 | 5 | 0 | 0 | Same UI coverage on Safari's engine |
| **Docker CI total** |  | **18** | **18** | **0** | **0** | `npm run typecheck` passes with 0 errors; workflow is green |

**Release Recommendation:** **Go (CI Green)** for the QA automation suite. The separate P0 horizontal IDOR remains a product defect and should be remediated before releasing the affected Toolshop application.

**CI evidence:** [Playwright QA Suite verification run](https://github.com/jesusdiazr/toolshop-playwright-ts-qa/actions/runs/48845694395) on `main`. PDF readiness is checked through the API and logged as `status: COMPLETED`; missing PDFs cannot make the cross-user authorization test pass on a `404`.

## 2. Failure Triage Log (Product Bug vs. Test/Env Issue)

| Incident | Observed Failure | Classification | Root Cause & Action Taken |
| --- | --- | --- | --- |
| **Triage #1** | Login test failed with `HTTP 423 Account Locked` on shared `customer@practicesoftwaretesting.com` | **Test Data / Env Issue** (Not a product bug) | Shared public demo account hit the 3-attempt lockout from external traffic. Auth-flow tests use per-test API users from `src/fixtures/test.fixtures.ts`; invoice checks use the seeded demo customer and skip only when the public account is locked. |
| **Triage #2** | Search tests timed out at 15s waiting for `GET /products/search`; cart test read qty `2` instead of `1` for `"Pliers"`; invoice PDF download returned `404` | **Test Code Issues** (Sync, row-matching, and API param bugs) | Trace and OpenAPI inspection showed: (1) Toolshop v2.5 sends HTTP `QUERY` for `/products/search`, (2) `.includes("Pliers")` matched `"Combination Pliers"` first, and (3) `/invoices/{invoice_number}/download-pdf` takes `invoice_number` rather than `id`. Fixed all three. |
| **Triage #3** | On `with-bugs`, searching for `non-existent-sku-xyz-99999` failed `expect(homePage.productCards).toHaveCount(0)` on both Chromium and WebKit (Received: `3`) | **Real Product Defect** (UI / Search logic) | **Repro:** Open `https://with-bugs.practicesoftwaretesting.com` and search `non-existent-sku-xyz-99999`. **Expected:** `0` product cards and visible empty-state message (`data-test="no-results"`). **Actual:** Page shows `"3 products found for 'non-existent-sku-xyz-99999'"` and renders 3 unrelated items (`Pliers`, `Slip Joint Pliers` with a broken image, and `Mini Screwdriver`). **Evidence:** [with-bugs-empty-search.png](evidence/with-bugs-empty-search.png). |
| **Triage #4** | On `api-with-bugs`, `GET /invoices` without an `Authorization` header failed `expect(response.status()).toBe(401)` (Received: `200`) | **Real Product Defect** (P0 API Security / Broken Access Control) | **Repro:** `curl -i https://api-with-bugs.practicesoftwaretesting.com/invoices`. **Expected:** `HTTP 401 Unauthorized`. **Actual:** Returned `HTTP 200 OK`, exposing protected invoice data without authentication. |
| **Triage #5** | With a real `COMPLETED` invoice PDF, another authenticated customer downloaded it from `GET /invoices/{invoice_number}/download-pdf` with HTTP `200` | **Real Product Defect** (P0 horizontal IDOR / broken object-level authorization) | The invoice-detail route checks ownership, but the PDF download route does not. The test first finds a `COMPLETED` PDF, then makes the cross-user request and strictly asserts `[403, 404]`; `test.fail(true, ...)` marks the currently observed HTTP `200` as a known expected failure, so this cannot pass on a missing file's `404`. The same defect was confirmed in Docker `sprint5` and on the public API. |
| **Triage #6** | Initial GitHub Actions UI tests (`auth-flows` and `cart-calculations` on Chromium and WebKit) encountered Cloudflare's “Performing security verification” interstitial on runner datacenter IPs | **CI Environment Issue** | The public demo endpoints challenge GitHub-hosted runner traffic and shared demo accounts can be locked by unrelated traffic. Resolved by running the official `sprint5` Docker stack in Actions with Node 24, QEMU for ARM64 images, a MariaDB readiness check, `migrate:fresh --seed`, `invoice:generate`, and `queue:work --stop-when-empty`. |

### Visual Evidence (Triage #3)

![Empty-state search bug on with-bugs showing 3 unrelated products](evidence/with-bugs-empty-search.png)

## 3. Known Risks & Next Steps

- Public-site invoice tests can skip with a clear reason if the shared demo account is locked, no invoices are seeded, or no `COMPLETED` PDF is available; Docker CI seeds the stack and drains the queue before tests, and the verified CI run has 0 skipped tests.
- Public shared demo-account lockouts (`HTTP 423`) remain external test-data noise; Docker CI uses its own seeded stack.
- The PDF horizontal IDOR remains a P0 application defect. The test will fail unexpectedly when the endpoint is fixed, prompting removal of its `test.fail()` annotation.
- Next steps: remediate the invoice PDF ownership check, add a cart edit/remove test, and add a checkout-to-invoice flow.
