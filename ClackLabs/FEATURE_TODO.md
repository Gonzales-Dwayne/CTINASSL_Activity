# ClackLabs — Remaining Implementation Work

_Last updated: 2026-12-02_

This document tracks what is still missing or needs hardening. It replaces the earlier feature checklist, which no longer reflected the current app.

---

## Current foundation

### Storefront

- [x] React + Vite single-page storefront with hash routing:
  - `#/` landing page
  - `#/products`
  - `#/products/:category`
  - `#/product/:id`
  - `#/login`
  - `#/admin`
- [x] Scroll-aware fixed header with mega menu.
- [x] Hero carousel and featured-product carousel.
- [x] Real product imagery across the catalogue.
- [x] 84-product catalogue with 3 categories:
  - Keyboards (35)
  - Keycaps (42)
  - Switches (7)
- [x] MongoDB-backed product data by default, with a `VITE_DATA_SOURCE=local` fallback.
- [x] Checkout flow with server totals, stock checks, order creation, and confirmation.
- [x] Account API for profile, password, addresses, wishlist, order history, and cart.
- [x] Catalogue category pages with sorting, counts, and dynamic active-tab indicator.
- [x] Product detail pages with sourced descriptions/specs and related products.
- [x] Search drawer over the loaded catalogue.
- [x] Customer account at `#/account`:
  - Profile editing
  - Password change
  - Order history and item details
  - Saved addresses/default address
  - Wishlist
- [x] Persistent MongoDB cart for signed-in users:
  - Guest cart in `localStorage`
  - Guest cart merged into MongoDB on login
  - Stock validation on every cart mutation
  - Quantity capped to available stock
  - Stock messages in product and cart UI
  - Local cart cleared on sign-out
- [x] Product wishlist save/remove action.
- [x] Storefront header account menu with account and sign-out actions.
- [x] Customer register/login/logout with bcrypt password verification and JWT sessions.
- [x] Admin login redirects directly to `#/admin`.

### Admin

- [x] Standalone admin shell with no storefront header, search, or cart.
- [x] Admin-only JWT-protected API.
- [x] Overview stats and recent products/orders.
- [x] Product CRUD:
  - Create
  - Search/read
  - Edit
  - Delete
  - Featured flag
  - Image path/URL preview
- [x] Order management:
  - Read
  - Update status
  - Delete
- [x] Customer management:
  - Read
  - Change role
  - Change password (invalidates existing sessions)
  - Delete
- [x] Safety guards:
  - Cannot change own role.
  - Cannot delete own account.
  - Cannot demote/delete the last administrator.
- [x] Dynamic sidebar indicator.

### Backend / data

- [x] Express 5 API connected to local MongoDB.
- [x] Seeded catalogue and category records.
- [x] Sourced product details for 82 of 84 products.
- [x] Health endpoint, image serving, CORS, JSON body limits.
- [x] Unique user email index and bcrypt password hashing.
- [x] Account API for profile, password, addresses, wishlist, order history, and cart.
- [x] Checkout API with order creation and confirmation.
- [x] Product/order/customer admin APIs.
- [x] Backend organized into `models/`, `controllers/`, `routes/`, `middleware/`, and `utils/` modules.

---

## P0 — Storefront and commerce blockers

### 1. Checkout and real order creation — completed core flow

- [x] Checkout route at `#/checkout` with contact, shipping, delivery, and payment form.
- [x] Server-validated order summary.
- [x] Server-side totals from current prices, shipping, and 8% tax.
- [x] Stock/quantity revalidation before order creation.
- [x] Order number generation.
- [x] Inventory decrement with rollback if a line fails.
- [x] Cart cleared only after the order is committed.
- [x] Order confirmation page at `#/order/:id`.
- [x] Orders appear in customer order history.
- [x] “What happens next” fulfilment messaging.
- [ ] Live payment provider integration. Current options are demo card (marked paid) and pay-on-delivery (pending).
- [ ] Payment gateway success/failure/cancel/retry states.
- [ ] Separate `order_details` records; new orders currently embed line items in `orders`.
- [ ] Actual confirmation email delivery. A notification document is queued, but no email provider is connected.

### 2. Customer account and order history — completed

- [x] Customer profile page at `#/account`.
- [x] Order history with expandable line items.
- [x] Order status and totals.
- [x] Update customer name/email.
- [x] Customer password change (invalidates existing sessions and signs out).
- [x] Saved addresses with one default address.
- [x] Wishlist add/remove and account wishlist view.
- [x] Header account menu links to the account page.

### 3. Cart persistence and inventory rules — completed

- [x] Signed-in carts stored in MongoDB (`carts` collection).
- [x] Guest cart remains in `localStorage` and merges on login.
- [x] Guest cart is device-local; signed-in carts sync across devices.
- [x] Product existence and stock validated on every cart read/write.
- [x] Quantities capped to available stock (maximum 99 per line).
- [x] Stock/availability shown on product pages and in the cart.
- [x] Stock is **not reserved** — inventory is only reserved once checkout exists.
- [x] Sign-out clears the local cart.
- [ ] Abandoned-cart recovery is not implemented (out of current scope).

### 4. Mobile navigation

- [ ] Add a mobile header menu/hamburger.
- [ ] Add mobile category navigation and mega-menu equivalent.
- [ ] Ensure search, account, and cart remain reachable on small screens.
- [ ] Add mobile admin navigation review where tabs overflow.

### 5. Schema alignment

Critical before checkout:

- [x] Normalize product identifiers as canonical `ClackLabs-` strings across products, carts, orders, and APIs.
- [x] Choose and apply one product ID strategy across products, carts, orders, and APIs.
- [x] Preserve legacy order snapshots; unresolved historical product ObjectIds are converted to `legacy-product:<id>` references.
- [x] Add a rerunnable, non-destructive product ID migration for existing users, carts, wishlists, and orders (`npm run migrate:product-ids`).
- [x] Confirm unique indexes for product slugs, order numbers, user emails, carts, and wishlists.

---

## P1 — Catalogue and product experience

### 6. Product model completeness

- [x] Group matching colorways as product variants; retain distinct IDs and variant-specific SKU, price, stock, and image.
- [x] Add per-variant SKU, price, stock, and image.
- [x] Add editable product image galleries rather than a single image.
- [x] Add image alt text and responsive image sizes.
- [x] Add quantity selector on product pages.
- [x] Add stock/availability state on product cards and detail pages.
- [ ] Add “notify me” / back-in-stock handling if desired.
- [ ] Replace remaining placeholder prices with confirmed PHP prices (including centavos where needed).
- [x] Complete sourced details for the two generic products:
  - clacklabs Moru
  - clacklabs Transparent
- [ ] Audit sourced descriptions/specs against current official product pages.

### 7. Search and catalogue discovery

- [x] Server-backed `/api/search` with relevance ranking.
- [x] Debounced drawer querying.
- [x] Search query and filters stored in the URL (`#/search?...`).
- [x] Search result ranking/relevance.
- [x] Recent searches, trending products, and live result previews.
- [x] Dedicated search results page with pagination.
- [x] Price, availability, category, and sorting filters.
- [x] Server-side pagination for search results. Admin order/customer tables still use client-side lists.

### 8. Admin catalogue management

- [x] Edit product details and specifications in the admin UI.
- [x] Image upload and local file storage (`server/uploads`).
- [x] Category management:
  - Create/rename/reorder categories
  - Category images/descriptions
  - Prevent deleting a category with products
- [x] Soft delete/archive and restore.
- [x] Product duplication.
- [x] SKU/barcode fields.
- [x] Bulk archive/restore and CSV import/export.
- [x] Low-stock thresholds and restock notes.

---

## P1 — Admin completeness

### 9. Orders

- [x] Add an admin order detail view with line items, customer, shipping address, totals, and payment status.
- [x] Add internal notes and fulfilment notes.
- [ ] Add refund/cancel workflows with payment-provider integration.
- [x] Add tracking number/carrier fields.
- [x] Add order export and date filtering.
- [x] Decide whether admins need to create manual orders: not currently supported; orders come through customer checkout.
- [x] Align status labels/transitions with the checkout lifecycle; cancellation is limited to pending orders until refunds are integrated.
- [x] Add audit history for status changes.

### 10. Customers

- [x] Add admin-created customer accounts.
- [ ] Allow editing customer name/email in the UI.
- [x] Show customer order history, order count, and paid lifetime value.
- [x] Show addresses and account status.
- [x] Add customer suspend/reactivate actions alongside delete.
- [x] Add audit history for role/password changes.
- [x] Protect last-admin changes with a shared database lock.

### 11. Admin experience and operations

- [x] Add pagination and server-side filtering to all admin tables (25-row pages; activity log uses 50-row pages).
- [x] Add date-range analytics and a paid-revenue-by-day chart.
- [x] Add confirmation dialogs instead of native `window.confirm`.
- [x] Add success notices that auto-dismiss.
- [x] Add loading skeletons and table empty states.
- [x] Record administrative product, category, order, customer, and settings changes; expose a paged activity log.
- [x] Add admin settings for store name, PHP currency, shipping prices/free thresholds, and tax rate; checkout reads these values.
- [ ] Add role-based permissions beyond `admin`/`customer` if needed.

---

## P1 — Authentication and security hardening

- [x] Require a strong `JWT_SECRET` in production; the development fallback is local-only.
- [x] Decide token storage: keep bearer tokens in localStorage for this school project; document the remaining httpOnly-cookie migration before public production use.
- [x] Use short-lived production access tokens (one hour) and revoke them on password changes, suspension, and global sign-out.
- [x] Add logout-all-devices/session revocation.
- [x] Add rate limiting to sign-in, registration, verification, and password-change endpoints.
- [x] Add Helmet and require an HTTPS production CORS allowlist.
- [x] Add email verification for new accounts, using configurable SMTP.
- [x] Forgot-password recovery is intentionally out of scope for this school project; document the limitation and admin reset path.
- [ ] Add password-strength rules and breached-password checks if required.
- [ ] Add CSRF protection if cookies are introduced.
- [ ] Add request validation/sanitization consistently (consider Zod/Joi).
- [x] Add audit logging for authentication and admin account/order actions.
- [x] Replace the temporary admin credential with a documented bootstrap/reset process.
- [x] Add session-expiry UX and redirect handling.
- [ ] Configure the deployed host, TLS certificate, and production secrets; see `SECURITY_OPERATIONS.md`.

---

## P2 — Content, accessibility, and SEO

- [x] Add footer navigation.
- [x] Add policy information pages (prototype limitations are explicit; confirm real legal/store terms before public launch):
  - Shipping
  - Returns/refunds
  - Warranty
  - Privacy
  - Terms
  - Contact/support
- [x] Add a 404 page and React error boundary.
- [x] Add skip-to-content link and page landmarks.
- [x] Add dialog focus trapping and focus restoration for drawers/modals.
- [ ] Audit keyboard navigation across header, mega menu, drawers, admin tables, and modals.
- [ ] Audit colour contrast, reduced motion, and screen-reader labels.
- [x] Add touch/swipe and keyboard controls to carousels (native horizontal scrolling plus arrow-key/buttons).
- [x] Add autoplay/pause behavior and slide indicators to the highlights carousel.
- [ ] Finish deployed page titles/meta/Open Graph review and add a sitemap after the production domain is selected; dynamic route titles, descriptions, OG defaults, and robots.txt are in place.
- [x] Add structured product data for SEO.
- [x] Remove the two unreferenced root hero JPG assets.
- [x] Verify catalogue image paths against local production source assets; deployed-host image checks remain pending.

---

## P2 — Testing, tooling, and operations

- [ ] Expand server tests to auth, product CRUD, order lifecycle, customers, and password resets. (Initial automated tests cover checkout totals, contact validation, and order lookup.)
- [ ] Expand client tests to cart totals, search, login redirects, and admin CRUD. (Initial tests cover PHP currency conversion and formatting.)
- [ ] Add end-to-end tests for browse → product → cart → checkout.
- [ ] Add accessibility tests (axe or equivalent).
- [x] Add CI for lint, build, and tests.
- [x] Add a root dev script to run client and server together.
- [x] Add server `dev` script with watch mode.
- [x] Add a root README documenting:
  - Prerequisites
  - MongoDB setup
  - `.env` configuration
  - Seed/sync commands
  - Admin bootstrap
  - Running client/server
- [ ] Add production deployment configuration after selecting a host and domain.
- [x] Add database backup and separate-database restore procedure.
- [ ] Add external monitoring/error tracking. The API health endpoint is available for a monitor to poll.
- [ ] Add image optimization. A 160 KiB gzipped JavaScript budget check is available.
- [x] Add pagination/query limits to protect the admin API as data grows.

---

## Known gaps and risks (quick reference)

- Checkout uses demo card/pay-on-delivery; no live payment provider is connected.
- No payment gateway failure/cancel/retry flow.
- Confirmation email delivery requires production SMTP configuration; the local checkout notification queue is still not an email sender.
- New orders embed line items; separate `order_details` records are not written.
- Product IDs use canonical `ClackLabs-` strings across products, carts, and order line items; user/order document IDs remain MongoDB ObjectIds.
- The header navigation is hidden below 820px with no mobile replacement.
- Search is server-backed; admin order/customer tables remain client-side lists.
- Admin product pricing is whole-dollar only.
- The JWT development fallback is accepted only outside production; production startup requires a 32-byte secret and exact HTTPS CORS origins.
- Bearer tokens remain in localStorage for this school project; production migration to secure httpOnly cookies is still open.
- Self-service password recovery is not implemented; users must contact an administrator through an external trusted channel.
- Tracking details can be stored manually, but no shipping-carrier, tax-provider, payment, or refund integration is connected.
- Production email verification requires SMTP credentials; email audit events are retained in MongoDB.
- Admin order/customer tables currently load a bounded list (up to 500 orders); full server-side pagination remains open.
- Automated coverage and CI are initial only; authentication, full CRUD, end-to-end, and accessibility suites remain open.
- Store policy copy is a prototype disclosure, not a reviewed/legal operating policy.
- Sitemap and production image verification depend on the deployed domain/host.
- Legacy order/customer data may not align with the current catalogue.

---

## Suggested implementation order

1. **Live payment provider, email delivery, and order_details** — finish commerce.
2. **Mobile navigation and responsive polish**.
3. **Admin order detail/refunds and customer management depth**.
4. **Auth/security hardening and audit logging**.
5. **Content, accessibility audit, SEO sitemap, expanded tests, and deployment host selection**.
