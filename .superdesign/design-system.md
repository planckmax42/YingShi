# Design System

## Product Context

This project is an EZUIKit JavaScript SDK demo built with React and Vite. The first screen should be a usable SDK console: video preview, connection configuration, and player controls. It should feel like a professional developer tool, not a marketing page.

## Visual Direction

- Style: clean developer console, dense but calm, high readability.
- Layout: full viewport app surface with a constrained main workspace.
- Primary focus: video player surface and initialization controls.
- Secondary focus: editable SDK configuration fields.
- Avoid decorative landing-page hero sections, nested cards, generic gradients, and oversized marketing text.

## Colors

- Page background: `#f4f7fb`
- Main text: `#101828`
- Secondary text: `#667085`
- Muted text: `#98a2b3`
- Surface: `#ffffff`
- Raised surface: `#f9fafb`
- Border: `#d0d5dd`
- Subtle border: `#eaecf0`
- Player black: `#050505`
- Primary: `#0f6fff`
- Primary hover: `#0b5ed7`
- Success: `#12b76a`
- Warning: `#f79009`
- Danger: `#f04438`

## Typography

- Font family: system UI stack, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, sans-serif.
- Base font size: `14px`
- Body line height: `1.5`
- Page title: `24px`, weight `700`
- Section title: `14px`, weight `700`
- Labels: `12px`, weight `700`, uppercase optional for compact metadata
- Button text: `13px`, weight `700`

## Spacing

- Page padding desktop: `32px`
- Page padding mobile: `16px`
- Grid gap: `20px`
- Panel padding: `20px`
- Compact gap: `8px`
- Form control height: `42px`

## Shape And Elevation

- Radius small: `8px`
- Radius medium: `12px`
- Radius large: `16px`
- Shadow panel: `0 18px 50px rgba(16, 24, 40, 0.08)`
- Focus ring: `0 0 0 3px rgba(15, 111, 255, 0.16)`

## Components

- Buttons: compact, icon-free text buttons are acceptable because the SDK method names are literal API actions. Primary action uses blue fill; secondary actions use white surface with border.
- Inputs/selects: full-width where possible, clear labels above fields, monospace for token-like values.
- Player surface: black viewport with a subtle border, fixed 3:2 desktop ratio matching SDK default; on mobile it should become 16:9.
- Control bar: wrap buttons into logical groups and preserve all existing SDK method labels.

## Responsive Rules

- Desktop: two-column layout with player/control workspace larger than configuration panel.
- Tablet/mobile: single-column layout; video fills available width; controls wrap without horizontal overflow.
- No text should overflow buttons or form controls.
