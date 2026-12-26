# Security Specification — Morrow Cafe

## 1. Data Invariants
1. **Menu Integrity**: Only verified admins (`mdhamza8886@gmail.com` or UID in `/admins/{uid}`) may create, update, or delete `/menuItems/{itemId}` or `/cafeSettings/config`.
2. **Order Ownership**: Every `/orders/{orderId}` must have `customerId == request.auth.uid`, an authenticated verified email token, initial status `'pending'`, `totalCents == subtotalCents + taxCents`, and server timestamps.
3. **Immutable Order Identity**: `orderNumber`, `customerId`, and `createdAt` cannot be modified after creation.
4. **Tiered Status Control**: Customers may only transition their own order from `'pending'` to `'cancelled'`. Only verified admins may move orders through `'pending'`, `'preparing'`, `'ready'`, `'completed'`, `'cancelled'` or edit kitchen notes.
5. **Relational Atomicity**: `/orders/{orderId}/items/{itemId}` and `/orders/{orderId}/contact/info` can only be created when the parent `/orders/{orderId}` exists after the batch (`getAfter`) with `customerId == request.auth.uid`.
6. **PII Isolation**: Customer email and phone are stored in `/orders/{orderId}/contact/info` and readable only by the order owner or verified admins.
7. **List Query Enforcement**: `/orders` list queries strictly enforce `resource.data.customerId == request.auth.uid || isAdmin()`.
8. **Path Variable Hardening**: Every single-document ID (`itemId`, `orderId`, `adminId`, `settingId`, `docId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Unverified Admin Spoof**: Token has `email: "mdhamza8886@gmail.com"` with `email_verified: false` creating `/menuItems/espresso`.
2. **Customer Menu Tamper**: Signed-in non-admin modifying `priceCents` on `/menuItems/flat-white`.
3. **Cross-Tenant Order Read**: Customer A running `get` on Customer B's `/orders/order-b`.
4. **Unscoped Order List Scrape**: Customer A attempting `list` on `/orders` without `where('customerId', '==', uidA)`.
5. **Owner Spoofing on Create**: Customer A creating `/orders/order-x` with `customerId: "uid-b"`.
6. **Status Shortcut on Create**: Customer A creating `/orders/order-x` with `status: "completed"`.
7. **Math Tampering on Create**: Customer A creating `/orders/order-x` with `subtotalCents: 1000, taxCents: 100, totalCents: 50`.
8. **Shadow Field Injection**: Customer A creating `/orders/order-x` with extra field `isPaid: true`.
9. **Customer Self-Approval**: Customer A updating their own order from `'pending'` to `'ready'`.
10. **Terminal State Resurrection**: Customer A updating their `'completed'` order back to `'cancelled'`.
11. **Oversized ID Poisoning**: Creating `/orders/` with a 1,500-character document ID containing spaces/symbols.
12. **PII Cross-Read**: Customer A reading `/orders/order-b/contact/info`.
