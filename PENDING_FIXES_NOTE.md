Pending local fixes not yet deployed

1. POS stock visibility:
- POS now falls back to `quantity` / `availableItems` when `branchStock` is missing, so legacy-stock products show in POS correctly.

2. Product profile modal sizing:
- Add / Edit / View product profile modal widened to near full width and taller viewport usage.

3. Product profile per-device defaults:
- Generated per-device records now default condition to `Used`.
- Device-level condition dropdown fallbacks now default to `Used`.

4. POS info icon behavior:
- POS Catalog `i` icon now opens the shared reusable `Product Details` entity modal, matching Inventory view behavior.

5. Reusable product details modal:
- Rebuilt shared product details modal to use current product schema.
- Added image gallery, product details, variant pricing/stock/specs, tracked device records, and metadata.
- Shared entity modal shell widened slightly for better usability.

6. Inventory tabs:
- Fixed lazy-loaded Orders / Transfers / Pre-Orders tabs by exporting their views correctly from `components/inventory/InventoryOperationsViews.tsx`.
- Added `SerialNumberTrackingView` to fix the Serial tab crash.
- Expanded Inventory `activeTab` typing to include additional tab ids used by the UI.

7. Inventory product list UI:
- Tightened product-list table column spacing.
- Added synced top horizontal scrollbar for smaller screens.
- Made the list header sticky.

8. Inventory runtime hotfix:
- Fixed TDZ / initialization issue in `components/Inventory.tsx` caused by the product-table scrollbar effect depending on a later-declared value.
- Local build now passes after this fix.

9. Product stock save for existing products:
- Fixed stock normalization in `hooks/useAppStore.ts` so editing an existing product quantity no longer gets overwritten by stale `branchStock` during save.
- Adding or reducing stock from Product Profile now reconciles branch stock correctly before Inventory totals are recalculated.

Reminder:
- Do not deploy until explicitly requested by the user.
