# DreamShop UX audit rollout

Scope: the owner-approved mobile UX audit (21 December 2026). Keep the large DreamShop mark, Ukrainian storefront copy, real catalog imagery, current authentication and existing discounts. Photo sourcing, gift bundles and loyalty remain deferred. Do not create orders, applications, accounts or promotions against production for testing.

| Stage | Scope | Acceptance |
| --- | --- | --- |
| 1 | Admin catalog rows and account greeting | Names have space, actions fit at 320/390/768, admin/logout remain usable |
| 2 | Shared typography, spacing and controls; account/auth recovery and missing pages | Readable form text, clear focus/feedback, 44px touch targets, no regressions at 320px |
| 3 | Catalog/create flow; product/category editors | Fast access to rows, narrow layouts, media and forms retain their current validation |
| 4 | Admin overview, orders and customers | Clear hierarchy, actions/status/errors stay understandable, scope/export and permissions unchanged |
| 5 | Cart and checkout | No clipping, matching price calculations, keyboard-friendly delivery selection, tested idempotent checkout |
| 6 | Home, catalog, product, gallery and personal screens | Stable hero, visible filters with empty search, predictable image dimensions, usable keyboard navigation |
| 7 | Motion/transition polish | Visible feedback without moving targets, reduced motion honored, no content hidden by transitions |
| 8 | Browser and live acceptance | Chromium, Firefox and WebKit where available; production public routes; report any unmet checks explicitly |

For visual checks use the report's 320×568, 390×844, 768×1024 and 1440×900 viewport sizes. Prefer comparing actual components before and after rather than applying typography sizes indiscriminately to the brand display.
