---
paths:
  - '**/*.tsx'
  - '**/*.jsx'
  - '**/*.html'
  - '**/*.css'
  - '**/*.svelte'
  - '**/*.vue'
---

# Accessibility (WCAG 2.2 AA)

Every screen meets WCAG 2.2 level AA on phones and desktops. These are the rules most often broken; the standard itself is the reference.

## Structure and names

- Native elements first: `button` for actions, `a` for navigation, `label` tied to every input. ARIA only when no native element fits, and then the full pattern from the ARIA Authoring Practices.
- One `h1` per view, headings in order, landmarks (`header`, `nav`, `main`) on every page.
- Every image, icon button and barcode scanner control has an accessible name. Decorative images use `alt=""`.
- Error messages name the field and say how to fix it; they are linked with `aria-describedby` and announced (live region) when they appear.

## Keyboard and focus

- Everything works with a keyboard alone, in a logical order, with a visible focus indicator that is not hidden by sticky headers or footers (2.4.11).
- Dialogs trap focus while open and return it to the control that opened them.
- No action needs dragging alone (2.5.7): reordering and swiping also have buttons.

## Visual

- Text contrast at least 4.5:1 (3:1 for large text); controls and focus indicators at least 3:1 against what is next to them.
- Pointer targets at least 24 by 24 CSS pixels (2.5.8).
- Content reflows at 320 CSS pixels wide and survives 200% text zoom without loss.
- Color is never the only signal: expiry states also use text or an icon with a name.
- Motion respects `prefers-reduced-motion`.

## Offline and sync states

Offline, syncing and conflict states are announced in text, not only by an icon or color.

## Tests

Each view has an automated accessibility check (axe or equivalent) in its tests, named after the AC it covers. Automated checks miss a lot: keyboard-only and screen reader passes of new views run by hand before the PR, and the PR says which ones ran.
