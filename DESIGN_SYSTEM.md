# DreamShop design system

DreamShop uses warm cream surfaces, deep aqua ink and restrained warm accents.
The storefront keeps the owner's full-screen logo and artwork, with a quieter
catalog and purchase flow. Manrope is the UI typeface and Cormorant Garamond
is the storefront display face; both come from Next's font loader with Cyrillic
and Latin subsets. Admin headings use the UI typeface.

## Where styles live

The root layout loads these styles in order. Keep specificity and responsive
rules intact when moving legacy CSS; check computed values at the old and new
breakpoints before removing overrides.

1. `globals.css`: legacy reset, routes and components. Existing `--color-*`
   and spacing properties remain for compatibility with unmigrated rules.
2. `styles/home-reference.css`: the extracted late owner-reference rules for
   the header, home hero and category artwork. It keeps the exact former slot
   before the final design-system overrides.
3. `styles/foundation.css`: shared layout, tokens, loading geometry and
   default keyboard focus.
4. `styles/storefront.css`, `styles/account-auth.css`, `styles/admin.css`:
   route-specific layout, density, responsive behavior and visual variants.
   The final storefront hero rules here own the full-screen logo composition.
5. `styles/controls.css`: semantic field, button, card, focus and feedback
   treatments shared by public, account, and admin flows. It uses existing
   class and state attributes; ARIA and visible copy remain in the components.

## Shared treatments

| Role | Token or implementation |
| --- | --- |
| Surface, ink, brand | `--ds-canvas`, `--ds-surface`, `--ds-surface-muted`, `--ds-text`, `--ds-muted`, `--ds-brand`, `--ds-brand-strong` |
| Fields | `--ds-field-border`, `--ds-field-surface`, `--ds-radius-field`, `--ds-field-height`; native checkbox and radio appearances remain distinct |
| Targets and geometry | `--ds-target` (44px), `--ds-field-height` (48px), `--ds-radius-card`, `--ds-page` (75rem), `--ds-gutter`, `--ds-section` |
| Keyboard | `--ds-focus-ring` on light surfaces and `--ds-focus-inverse` in the dark storefront header. Wrapped fields show the ring on their outer boundary. |
| Feedback | `--ds-feedback-error`, `--ds-feedback-success`, and `--ds-feedback-pending`. Use explicit text, proper field associations and live status where appropriate; color alone does not convey state. |
| Motion | `--ds-motion-fast`, `--ds-motion-standard`, `--ds-motion-showcase`, and `--ds-motion-ease`. Keep movement purposeful and disable nonessential animations/transitions with `prefers-reduced-motion`. |

Keep buttons and links semantically distinct. Preserve pending, disabled,
empty, and failure states. Pair product images with appropriate `sizes`,
intrinsic dimensions or a reserved aspect ratio, specific alt text, and a
visible fallback. Never replace real catalog photos with placeholder art that
suggests it is the actual product.

## Visual checks

See [reference captures](docs/design-reference/README.md) and the
[interaction-state matrix](docs/design-reference/state-matrix.md). Captures
are evidence for the revision that produced them, not visual approval of
later changes.

Review desktop 1440×900, tablet 768×1024, mobile 390×844, and narrow reflow at
320px for relevant changes. Check keyboard focus, visible validation, zoom,
touch targets, layout stability, current loading/empty/error states, and
reduced motion. Run the Chromium fixture and regenerate affected captures
when a storefront change alters appearance. Preview production separately
without publishing or changing catalog data.
