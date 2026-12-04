# Design notes

Direction: quiet scientific-editorial. Navy for action, teal for data and markers, serif display type, generous whitespace. Not based on UXKIN comparisons (not connected); built from the existing brand.

## Colour (light / dark)
- bg `#f6f7f9` / `#0d131b`: page. surface `#fff` / `#151d28`: cards.
- ink `#131c2a` / `#e8edf4`: text. muted `#566274` / `#9ba7b8`: secondary text (both pass 4.5:1).
- accent `#1f3a5f` / `#8fb4e8`: buttons, links, active nav.
- accent-2 `#26705f` / `#6cc4ae`: eyebrow, section numbers, bullets, SGPA bars.
- line `#e1e5ec`, line-strong `#cdd4de`: borders and rules.

## Type
Fraunces 600 for h1/h2 and numbers, Inter 400/500/600 for the rest. Scale: .78, .875, 1, 1.125, 1.25, 1.5rem, hero clamp(2.75rem, 8vw, 4.75rem). Body 16px, line-height 1.7, text measure 62ch.

## Spacing, shape, depth
8-based scale (4 to 96px). Radius 8 / 14px, pills for buttons and tags. Two shadows: resting and hover.

## Components
Pill buttons (primary / secondary), tags, cards with hover lift, chip lists, ruled stat strip, numbered section labels (CSS counters), certificate lightbox with arrows.

## Behaviour (script.js)
Theme toggle (remembers choice), scroll progress bar, active-section nav, scroll reveal and count-up, animated SGPA bars, accessible lightbox (focus trap, arrow keys, Esc), skip link. All respect prefers-reduced-motion and degrade without JavaScript.
