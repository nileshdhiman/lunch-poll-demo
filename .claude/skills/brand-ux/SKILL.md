---
name: brand-ux
description: Brand, UX writing and accessibility standards for anything user-facing - screens, components, emails, error messages, notifications, copy. Use when specifying, building or reviewing UI or user-visible text.
---

# Brand & UX standards

Policy owner: `sdlc.config.json → owners.policyOwners.brand-ux`. Replace placeholders with your design system.

## Rules
1. **Design system first** — use existing components and tokens (colour, spacing, type) from `CHANGE-ME: design system path/URL`; no one-off styles.
2. **Voice** — plain, friendly, concise; sentence case for headings and buttons; no jargon or internal names.
3. **Buttons say what they do** ("Export CSV", not "OK"); destructive actions are labelled and confirmed.
4. **Errors** say what happened and what to do next, never blame the user, never show codes alone.
5. **Empty, loading and error states** are designed for every new screen or list.
6. **Accessibility (WCAG 2.2 AA)** — keyboard reachable, visible focus, labels on inputs, alt text, contrast ≥ 4.5:1,
   no information by colour alone, respects reduced motion.
7. **Responsive** — works at 320px width and at 200% zoom.
8. **Localisation-ready** — no concatenated strings, no text in images, dates/numbers formatted by locale.

## Verification
For UI changes use the screenshot loop: implement → screenshot → compare to the mock/spec → adjust. Include the
final screenshots (or their paths under `changes/<id>/evidence/`) in the PR.
