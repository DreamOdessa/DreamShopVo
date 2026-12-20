# DreamShopVo Agent Guide

## Project Scope

The primary production application is `apps/web`: Next.js 16, React 19 and
Supabase. `apps/worker` is a Cloudflare Worker for R2 media, Telegram and Nova
Poshta; `supabase` contains the SQL schema, migrations and RLS contracts.

Only `apps/web`, `apps/worker` and `supabase` are production code. Firebase,
Prisma, the root CRA and the root Vercel API were decommissioned on 2026-08-29
after the catalog migration was confirmed by the owner. Do not reintroduce
those stacks or their configuration files.

## Local Review Skills

Use the matching project skill from `.agents/skills/<skill-name>/SKILL.md` when the request or affected area matches it:

- `marketplace-code-audit`: broad review of storefront, admin, catalog, cart, checkout, orders and data flows.
- `marketplace-bug-fix`: reproduce, isolate, fix, and regression-check a reported marketplace defect.
- `unslop`: polish visual direction and remove generic UI styling while preserving the brand and purchase flow. Pair it with `marketplace-ui-review` for responsive and accessibility checks.
- `marketplace-ui-review`: inspect responsive layout, accessibility, interaction states, and marketplace usability.
- `performance-review`: inspect bundle size, rendering, data fetching, image delivery, and loading behavior.
- `security-review`: inspect auth, authorization, Supabase RLS, Worker code, secrets, uploads, input validation, and dependencies.
- `seo-review`: inspect routes, metadata, product discoverability, crawlability, structured data, and indexable content.
- `dead-code-cleanup`: identify unused code and dependencies with evidence before removing anything.

For a review, report findings first with severity and file/line references, then assumptions, test gaps, and a short summary. Do not claim a fix without verification.

## Storefront Design Tooling

- Use the existing design system in `apps/web/src/app/styles/` and references in `docs/design-reference/`.
- Reuse Lucide React for icons, CSS for simple motion, and the installed GSAP for sequences that need orchestration. Follow reduced-motion preferences.
- Check desktop and mobile with the existing Playwright fixture and axe checks. Use `https://dreamshop-next.vercel.app/` for live storefront QA.
- Unslop is a design aid, not permission to publish or change production data. Keep reference images separate from the live catalog. Prefer the project's own Playwright workflow over optional upstream scripts; review scripts before executing them and avoid capturing signed-in or customer data.
- Prefer Astra 6.3 for non-design tasks when available in the current Codex environment. Do not treat it as selected until the runtime confirms it; report when it cannot be used.

## Working Rules

- Read the relevant existing code and current git diff before editing.
- Preserve unrelated user changes.
- Keep changes scoped to the request. Do not remove catalog data, Supabase
  migrations, R2 media or owner-supplied design assets without explicit
  confirmation and evidence.
- Never place Supabase service-role keys, Telegram secrets, Cloudflare
  credentials or `CLOUDINARY_URL` in client code or public
  environment variables.
- Treat Supabase writes, R2/storage changes, migrations and dependency
  removals as potentially destructive. Inspect exact targets first and verify
  after changes.
- Prefer `rg` for code search and `apply_patch` for manual edits.

## Verification

Use the narrowest useful checks, then run the matching package build for
application changes. For UI changes, use the local production fixture and
inspect desktop and mobile states when available. For data or security changes,
verify rules and both success and failure paths.

Useful commands:

```bash
# New web app
npm --prefix apps/web run typecheck
npm --prefix apps/web test
npm --prefix apps/web run test:e2e:chromium

# Cloudflare Worker
npm --prefix apps/worker run typecheck
npm --prefix apps/worker test

```
