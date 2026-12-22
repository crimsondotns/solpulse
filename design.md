# Grok Design System Analysis

> Source: https://grok.com/ (logged-out home, dark mode)
> Measured: December 22, 2026, headless Chrome 1440×900, prefers-color-scheme: dark
> Method: live DOM + computed styles via Chrome DevTools Protocol, plus the four stylesheets served from cdn.grok.com/_next/static/chunks/*.css (CSS custom properties --grok-*)
> Verification: page title "Grok", real app shell rendered (logo, "What's on the agenda today?", composer, Sign in / Sign up). Not a Cloudflare challenge page (only the passive /cdn-cgi/challenge-platform jsd telemetry script is present).

Color values declared as lab() in Grok's CSS were converted to sRGB hex. color(srgb …) computed values were converted to hex as well.

---

## 1. Visual Theme & Atmosphere

Grok's dark UI is calm, warm and almost entirely monochrome. The canvas is a warm near-black charcoal (#1e1d1d), not pure black. Text is a warm off-white (#e6e5e3) softened by opacity steps rather than separate gray hues. Surfaces are quiet: the composer pill sits on a slightly darker #191919 with a hairline border, and the page has generous empty space around a single centered column.

Controls are soft and friendly: pill-shaped buttons (fully rounded), rounded list rows, and a large pill-shaped input. There are no gradients, no glows, and no decorative color. Accent color (blue) exists in the token set but is not used on the home screen chrome. Status colors (green, orange/yellow, red, purple) are reserved for meaning.

The overall feel is "native app" rather than "trading terminal": rounded, low-contrast borders, subtle shadows only on floating layers, and short, eased transitions (0.12s–0.2s).

### Key Characteristics
- Warm charcoal canvas #1e1d1d, slightly lighter pane #282726, darker elevated/composer #191919.
- Warm off-white text #e6e5e3 with opacity-based secondary/tertiary levels.
- Pill buttons (border-radius 999px) and rounded composer (28–29px).
- Hairline borders: #383836 solid, or white at 6–14% opacity.
- Flat content surfaces; shadows only for menus, overlays, modals.
- Clean sans-serif typography (Grok's own "X-VF" / "X-VF Display" variable sans), medium weights around 425–525.

---

## 2. Color Palette & Roles

### Surfaces (dark)
| Token | Value | Role |
| :--- | :--- | :--- |
| --grok-canvas / --grok-bg-canvas / chat / sidebar | #1e1d1d | Page background (measured on main app wrapper) |
| --grok-pane / --grok-bg-pane | #282726 | Pane / secondary surface (measured on <html>) |
| --grok-gray-150 / --grok-elevated | #191919 | Composer input, elevated/skip-link surface |
| --grok-base-wash | #ffffff | Base for translucent white fills |

### Translucent fills (dark)
| Token | Value |
| :--- | :--- |
| --grok-bg-secondary | white 8% (measured on composer "+" button) |
| --grok-bg-secondary-hover | white 12% |
| --grok-bg-secondary-active | white 16% |
| --grok-bg-tertiary | white 6% |
| --grok-bg-hover | white 6% (dark override of 5%) |
| --grok-bg-active | white 10% (dark override of 7%) |
| --grok-bg-quaternary | white 4% |
| --grok-bg-scrim | black ~50% (dark) |

### Text (dark)
| Token | Value | Computed |
| :--- | :--- | :--- |
| --grok-base / text primary | #e6e5e3 | color(srgb 0.9018 0.8981 0.8902) |
| text secondary (64.7% of base) | ≈ #9f9e9d | secondary labels, suggestion rows |
| text tertiary (46.7% of base) | ≈ #7b7a79 | placeholder, muted icons |
| text quaternary (13.3%) | ≈ #393837 | disabled |
| --grok-on-primary | #1e1d1d | text on light primary buttons |

### Borders (dark)
| Token | Value |
| :--- | :--- |
| --grok-border-secondary | #383836 (measured on composer and "Sign in") |
| --grok-border-primary | #605e59 |
| --grok-border-tertiary | white 6% |
| --grok-border-secondary-translucent | white 14% |
| focus ring | accent at 80% |

### Primary / action
| Token | Value |
| :--- | :--- |
| --grok-bg-primary (primary button) | #e6e5e3 (measured on "Sign up") |
| --grok-bg-primary-hover | ≈ #f8f8f7 |
| --grok-bg-primary-active | ≈ #d3d2d0 |

### Semantic accents
| Token | Value | Use |
| :--- | :--- | :--- |
| --grok-accent / blue | #0087fd | links, focus, selection (accent 30% selection) |
| --grok-success / green | #26c873 | positive / live |
| --grok-warn / yellow | #ff9704 | warning / pending |
| --grok-orange | #ff6700 | alert |
| --grok-danger / red | #ff283a | negative / error |
| --grok-purple | #7b5ffd | special highlight |
| Semantic secondary fills | hue at 14% (hover 18%, active 24%) | tinted badge backgrounds |

---

## 3. Typography Rules

### Font Family
- Grok: --grok-font-sans: "X-VF", system-ui, -apple-system, "Segoe UI", sans-serif; display "X-VF Display".
- **App rule (user preference): use ONE system sans-serif stack everywhere** — system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif. No serif and no monospace anywhere (Grok defines an "X Mono" token for code, but it is deliberately not used in this app). Numbers use font-variant-numeric: tabular-nums.

### Hierarchy (measured / tokens)
| Role | Size | Weight | Line height | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Display (home headline) | 28px | 525 | normal | measured on "What's on the agenda today?" |
| Title medium | 20px | 525 | 26px | |
| Title small | 17px | 650 | 22px | |
| Body | 15px | 425 | 24px | letter-spacing ≈ 0.0027em |
| Toolbar / buttons | 14–15px | 500–525 | 21–22px | |
| Hint / meta | 12px | 425 | 16px | letter-spacing 0.01em |
| Section headline | 13px | 525 | | |

Weights: regular 425, medium 525, semibold 650, bold 700. Tracking is near zero; Grok does not use tight negative tracking.

---

## 4. Component Stylings

### Buttons
**Primary (Sign up):** pill, background #e6e5e3, text #1e1d1d, no border, height 36px, padding 0 12px, 15px / 525, radius 999px.
**Secondary / outline (Sign in):** pill, transparent background, 1px solid #383836, text #e6e5e3, height 36px, radius 999px.
**Ghost / icon:** transparent, radius 999px (icon buttons 32–36px), color secondary; hover uses white 6%.
**Soft circle (composer "+"):** 32×32, background white 8%, radius 999px.
**Small pill (cookie banner):** height 29px, padding 4px 12px, 14px / 500, radius 9999px; primary white #fcfcfc.

### Pill input (composer)
- Background #191919, 1px solid #383836, radius 29px (token --grok-radius-composer 28px), height 58px, padding 12px.
- Text 15px / 425; placeholder tertiary (#e6e5e3 at 46.7%).
- No drop shadow on the resting composer on the home page.

### List rows (suggestions)
- Height 48px, radius 10px, padding 0 12px 0 13px, text secondary, 15px.

### Cards / surfaces
- Cookie notice: background #1e1d1d, 1px border white 12%, radius 16px, padding 14px 16px.
- Panels use radius 16px; cards 18px; overlays 20px; islands 22px.

### Navigation
- Minimal top bar: logo left, actions right (icon + outline pill + primary pill). Height of title bar token 56px.
- Nav items: 15px, text primary/secondary, hover white 6%, rounded 10–12px.

### Badges
- Small pill (radius 999px), 12px text, semantic color text on that color at 14% opacity.

### Modals / drawers
- Radius 16–20px, surface #191919 or #282726, hairline border, scrim ~50% black, shadow --grok-elevation-modal (dark): 0 12px 40px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.35).

---

## 5. Layout Principles

### Spacing scale
1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 20, 24px (--grok-space-*), paragraph 16px, heading-before 32px.

### Container
- --grok-page-max-width: 800px for reading; home column/composer measured 764px wide.
- For data-dense trader tables, keep a wider canvas (up to ~1120px) while using Grok surfaces, radii and spacing.

### Row heights
- --grok-row-height 40px; suggestion rows 48px; buttons 32–36px.

### Border-radius scale
2, 4 (xs), 6 (sm), 8 (md), 10 (control), 12 (lg), 14 (alert), 16 (panel), 18 (card), 20 (overlay), 22 (island), 24 (xl), 28 (composer), 999 (full).

---

## 6. Depth & Elevation (dark)
| Level | Treatment |
| :--- | :--- |
| Flat | no shadow; separation by surface tone + hairline border |
| Raised | 0 2px 8px rgba(0,0,0,.18) |
| Outline diffuse | 0 0 0 1px rgba(255,255,255,.086), 0 12px 32px rgba(0,0,0,.25) |
| Menu / composer | 0 2px 6px rgba(0,0,0,.30), 0 8px 12px rgba(0,0,0,.25) |
| Overlay | 0 4px 16px rgba(0,0,0,.40), 0 1px 3px rgba(0,0,0,.30) |
| Modal | 0 12px 40px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.35) |

Motion: durations .12s fast, .18s base, .2s morph/pane; easing cubic-bezier(.2, 0, 0, 1).

---

## 7. Do's and Don'ts

### Do
- Use #1e1d1d canvas, #191919 composer/elevated, #282726 pane.
- Use #e6e5e3 primary text, ≈ #9f9e9d secondary, ≈ #7b7a79 tertiary.
- Use pill buttons (999px); primary = light #e6e5e3 with dark text; secondary = outline #383836.
- Use hairline borders #383836 or white 6–14%.
- Use 16px radius for panels, 10px for controls/rows, full pills for badges and inputs.
- Keep one sans-serif family everywhere; use tabular-nums for numbers.

### Don't
- Don't use pure black #000000 canvases or cold blue-black surfaces.
- Don't use gradients, neon glows or purple ambient light.
- Don't use serif or monospace fonts.
- Don't use sharp 0px corners on containers or buttons.
- Don't use semantic colors for decoration; only for status and deltas.

---

## 8. Responsive Behavior
- Desktop ≥ 1024px: full top bar with inline nav and actions.
- Tablet/mobile < 768px: nav collapses into a menu; actions stay visible; content padding reduces from 24px to 16px.
- Tables scroll horizontally inside their panel.
- Touch targets ≥ 36px (Grok buttons 36px; rows 40–48px).

---

## 9. Agent Prompt Guide

### Quick Color Reference
- Canvas: #1e1d1d · Pane: #282726 · Elevated/composer: #191919
- Text: #e6e5e3 / #9f9e9d / #7b7a79
- Border: #383836 · Strong border: #605e59
- Primary button: #e6e5e3 bg, #1e1d1d text
- Accent #0087fd · Success #26c873 · Warn #ff9704 · Danger #ff283a · Purple #7b5ffd

### Iteration Guide
1. Canvas #1e1d1d, panels #191919 with 1px #383836 border, radius 16px, no glow.
2. Font: system sans-serif stack only; page title 28px weight 500–600; body 14–15px.
3. Buttons and badges are pills (999px); inputs are pills.
4. Primary CTA is light (#e6e5e3) with dark text; secondary is outline.
5. Hover states use white 6%; active nav uses white 8–10%.
6. Status: Live #26c873, Warming #ff9704, Signal #7b5ffd, negative #ff283a, each on 14% tint.
7. Shadows only on drawers/menus.
