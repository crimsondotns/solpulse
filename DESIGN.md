---
version: alpha
name: Grok
description: >
  Design system of grok.com, the Grok product. A quiet, single-task
  instrument: near-black ink on a near-white canvas (or the inverse in
  dark mode), Universal Sans with slight negative tracking, and one
  centered prompt. Reconstructed from public browser measurements of
  grok.com (2026). Not an official xAI brand book, and not the x.ai
  marketing site.
---

# Grok

The interface is the design. Grok does not decorate a conversation — it clears a field for one.

## Overview

Grok is a focused instrument, not a dashboard. The emotional target is calm confidence: a page that feels inevitable, with one thing to do and a lot of quiet around it. Personality lives in the answers, not in the chrome. Wit, directness, and technical honesty belong in copy; the surface stays neutral, monochrome, and slightly soft.

Two surfaces share one system:

- **Light workspace.** A near-white canvas (`#FCFCFC`) with near-black ink (`#050505`). This is the reading and working mode: conversation column, composer, chips.
- **Dark product.** The same polarity flipped. Near-black fields (`#050505`, warm `#0F0D0A`) with off-white ink (`#FCFCFC`) and muted gray support (`#9E9E9E`). Dark is the character of the product home, pricing, and themed conversation — not a different brand.

The hero is always one centered prompt. Everything else — sidebar history, model chip, plan cards, a product callout — is subordinate and low-density. There is no decorative display face, no illustration system in the chrome, and no second accent competing with the ink.

**Audience.** People who open Grok to ask one hard thing and read the answer. The UI should disappear within a second of focus.

**What this file is not.** x.ai (the company site) is a related but different system: dark-only marketing, Geist Mono eyebrows, giant negative-tracked headlines. Do not import that marketing vocabulary into grok.com chrome. Universal Sans is a licensed face; ship Inter or Geist as the substitute unless the real family is licensed.

## Colors

Ink does the work. Orange is atmosphere. Blue is a link, not a brand fill.

```yaml
colors:
  primary: "#050505"
  on-primary: "#FFFFFF"
  secondary: "#636363"
  tertiary: "#FF6A3D"
  neutral: "#FCFCFC"

  surface: "#FCFCFC"
  surface-input: "#F4F4F3"
  surface-chip: "#F1F1F0"
  hairline: "oklch(0.1157 0 0 / 0.06)"
  hairline-solid: "#EEEEEE"
  hairline-strong: "#DDDDDD"
  ink-soft: "#555555"
  panel: "#262626"

  canvas-dark: "#050505"
  canvas-dark-warm: "#0F0D0A"
  on-dark: "#FCFCFC"
  on-dark-muted: "#9E9E9E"
  accent-orange: "#FF6B35"

  link: "#0890FF"
  link-deep: "#3860BE"
```

- **Primary — Ink `#050505`.** Near-black, one step off pure black. Body text on light, the filled pill, the circular voice/send control. This is the brand color. A crawl that labels `#0890FF` "primary" is measuring links, not chrome.
- **On-primary — `#FFFFFF`.** Label on every filled ink control.
- **Secondary — Mute `#636363`.** Captions, placeholders, metadata, inactive hints on light. On dark, the equivalent role is **On-dark muted `#9E9E9E`**.
- **Tertiary — Aura `#FF6A3D`.** Warm orange used only as an edge glow or a rare promotional word (`#FF6B35` is the same hue as measured on dark). Never a button fill, never body text, never a large surface.
- **Neutral — Paper `#FCFCFC`.** The light canvas. A hair off white so the page does not glare. The prompt sits on a slightly grayer **Input `#F4F4F3`**; model chips sit on **Chip `#F1F1F0`**.
- **Hairline.** Prefer the translucent ink `oklch(0.1157 0 0 / 0.06)` on light (about 6% of `#050505`). Use `#EEEEEE` / `#DDDDDD` only when a solid CSS border is required. On dark, a 1px line at low-white opacity (`color-mix(in srgb, #FFFFFF 12%, transparent)`) replaces the shadow.
- **Dark grounds.** `#1E1D1D` is the measured grok.com dark canvas (warm charcoal, not pure black). `#191919` is the composer and elevated frost. `#282726` is a pane. Text is warm off-white `#E6E5E3`. Muted support is about 65% of that ink (`#9F9E9D`). Do not restyle dark as a green blotter or a pure `#000` terminal.
- **Frost (requested dark blur).** Measured grok chrome is mostly opaque. This system adds one blur layer on floating chrome only, so the dark field still reads as Grok and the depth reads as glass:
  - Rail, plates, filter pills: `background: rgb(25 25 25 / 0.62)` + `backdrop-filter: blur(22px) saturate(1.35)` + 1px `white / 10%` edge.
  - Drawer / menu: stronger frost `rgb(25 25 25 / 0.78)` + `blur(28px)`, shadow `0 12px 40px rgb(0 0 0 / 0.5)`.
  - Scrim: `rgb(0 0 0 / 0.48)` + `blur(10px)`. Not a second color.
  - Composer: `#191919` at 72% opacity, radius 28px, blur 18px, border `#383836`.
  - A single warm edge aura (`#FF6700` at ~16%, off the corner) exists only so the frost has something to catch. It is not a fill, not a gradient button, and not a blue wash.

- **Link `#0890FF` / `#3860BE`.** Answer links and the rare in-content interactive blue. Do not recolor buttons, the logo, or the composer with it.

Contrast on the measured ink/paper pairs clears WCAG AA. Do not gray the primary text "to look softer" — softness comes from tracking, weight, and whitespace, not from low-contrast ink.

## Typography

One grotesque, slight negative tracking, no display costume. The UI is set, not styled.

Universal Sans is the only UI family (measured on every captured grok.com page). Fallback stack: `universalSans, Inter, Geist, Roboto, "Helvetica Neue", Arial, sans-serif`. Closest open-source substitutes: **Inter** or **Geist**. IBM Plex Mono appears only inside code. A serif (Times) is rare and must not be introduced into chrome.

Default tracking is `-0.006em` (about `-0.1px` at 16px). Weight 400 for reading, 500 for labels. Do not jump to 700 except a single product/plan title.

```yaml
typography:
  display:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.01em
  title:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 32px
    letterSpacing: -0.006em
  title-sm:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 20px
    fontWeight: 550
    lineHeight: 28px
    letterSpacing: -0.006em
  body:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: -0.006em
  prompt:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.006em
  label:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 21px
    letterSpacing: -0.006em
  body-sm:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: -0.006em
  caption:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: -0.006em
  meta:
    fontFamily: "universalSans, Inter, Geist, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0em
  code:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
```

| Role | Use |
| --- | --- |
| Display | One plan or product heading. Not the empty-state wordmark treatment, and never stacked. |
| Title / Title-sm | Conversation title, section name, plan name. Weight 500–550, not black. |
| Body / Prompt | Answers and the composer. Prompt line-height is looser (28px) so a single line breathes. |
| Label | Buttons, nav, the model chip. Sentence case. Not uppercase. |
| Caption / Meta | Timestamps, footnotes, legal. Meta is the floor — do not go below 12px. |
| Code | Fenced blocks and inline code only. |

The measured type scale on grok.com is tight: 24, 16, 15, 14, 13, 12, with 30px and 20px reserved for plan/product headings. 15px may appear in dense UI; prefer the roles above rather than inventing a new step. Do not set marketing-scale 72–96px headlines inside the product. That scale belongs to x.ai, not grok.com.

## Layout

One column, one task, generous empty field.

```yaml
spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  compact: 6px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  section: 36px
  3xl: 48px
  4xl: 64px
```

The spacing base is 2px, but the rhythm people feel is an 8px grid. Use the named steps; do not invent 10px or 18px.

- **Compact (4–8px).** Icon-to-label gaps, chip internals, metadata.
- **Standard (12–16px).** Composer padding, control padding, list rhythm.
- **Section (24–48px).** Gap from wordmark to composer, composer to callout, card to card. 36px is a measured interval — keep it when matching an existing stack, otherwise snap to 32 or 48.

**Page models.**

- **Home.** Vertical stack, horizontally centered: mark or wordmark, prompt composer (max about 720px), optional suggestion chips, one quiet callout. The rest of the viewport is empty on purpose.
- **Conversation.** A reading column (about 680–760px) with the composer anchored to the bottom of that column, not stretched to the viewport edge. Sidebar history is a separate narrow rail; it does not compete with the answer.
- **Plans.** Centered row of equal-height cards (three-up on desktop, stacked on small screens). One card may be emphasized; the others stay quiet.

Breakpoints: stack to a single column under 768px. Touch targets stay at least 40px. No horizontal page scroll. Sidebar collapses; it does not squeeze the reading column into a sliver.

## Elevation & Depth

Depth is a surface change and a hairline, not a shadow.

Grok's crawl shows several distinct shadows in the wild, but the designed system does not lean on them. Cards do not float. Modals, if any, may carry a single soft ambient shadow; product cards, plan cards, and the composer do not.

- **Level 0 — Flat.** Canvas itself. No border, no shadow.
- **Level 1 — Hairline.** 1px border in `{colors.hairline}` (light) or 12% white (dark). Composer, plan cards, callouts, secondary buttons.
- **Level 2 — Surface shift.** Input `#F4F4F3` on paper `#FCFCFC`, or panel `#262626` on canvas `#050505`. This is how "raised" is supposed to read.
- **Level 3 — Whisper.** Optional, rare: a very soft shadow only under a popover or the composer while focused. Never a stacked card shadow, never a colored glow except the aura.

Selected or heavier containment uses a **2px** border, not a deeper shadow.

## Shapes

Corners are soft. Controls are pills. Nothing is sharp.

```yaml
rounded:
  none: 0px
  xs: 6px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  prompt: 28px
  pill: 9999px
```

- **Pill `9999px`** is the interactive shape: buttons, chips, toggles, the circular send/voice control.
- **Prompt `28px`** is the composer. Wide, soft, not a stadium unless the field is a single short line — the measured composer is a large rounded rectangle, with circular controls inside it.
- **sm–xl (8–24px)** are surfaces: code blocks, callout panels, plan cards. 16px and 24px are the ones to reach for first. 6px is for tiny insets (code chips, kbd), not cards.
- **none** is for full-bleed bands and the page itself. Do not square a button to match a card.

## Motion & Micro-interaction

Calm. If a motion can be deleted and the product still feels finished, delete it.

```yaml
motion:
  hover:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  press:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  focus:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  aura:
    duration: 2400ms
    delay: 0ms
    timingFunction: ease-in-out
```

- Hover and focus change opacity, border, or background by one surface step. No scale-up, no bounce, no parallax.
- Press may drop opacity slightly (about 0.92). Do not squash the pill.
- The warm edge aura, when present, breathes slowly (well over a second). It is atmosphere at the edge of the composer or the page, not a loading spinner.
- Streaming text appears as text, not as a theatrical reveal. A small thinking indicator is enough.
- Respect `prefers-reduced-motion`: kill the aura pulse and keep opacity changes instant.

## Voice & Content Strategy

The chrome speaks in short, plain labels. The model speaks in the answer.

- **Sentence case** everywhere: "Sign up", "New chat", "Fast". Not "SIGN UP", not title case for every noun.
- **Labels are verbs or nouns, not slogans.** The composer placeholder is a question the product is ready to hear ("What do you want to know?"), not a marketing line.
- **One idea per surface.** A callout has a title, one sentence, one action. A plan card has a name, a price, one CTA, and a quiet feature list.
- **No exclamation points in chrome.** No emoji as iconography. No "Let's go" energy.
- **Answer chrome stays out of the way.** Copy, regenerate, and thumbs sit in a lightweight row under the answer, smaller than body and lower contrast than the text.
- **Empty states are an invitation, not an error.** Center the composer. Do not fill the void with tips, carousels, or three feature columns.
- **Legal and privacy** stay at caption size, muted, and out of the hero.

## Components

```yaml
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px 16px
    height: 36px
  button-primary-hover:
    backgroundColor: "#1A1A1A"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px 16px
    height: 36px
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px 12px
  icon-button:
    backgroundColor: transparent
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    size: 36px
  voice-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    size: 36px
  prompt-bar:
    backgroundColor: "{colors.surface-input}"
    textColor: "{colors.primary}"
    typography: "{typography.prompt}"
    rounded: "{rounded.prompt}"
    padding: 12px 16px
  chip:
    backgroundColor: "{colors.surface-chip}"
    textColor: "{colors.primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.pill}"
    padding: 6px 12px
  chip-model:
    backgroundColor: transparent
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  sidebar-item:
    backgroundColor: transparent
    textColor: "{colors.primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 8px 12px
  plan-card:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.on-dark}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.xl}"
    padding: 24px
  callout:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: 16px
```

### Prompt composer

The product. A wide field on `{colors.surface-input}`, radius `{rounded.prompt}`, padding 12–16px. Anatomy, left to right: a leading **+** (attach), the prompt (placeholder in `{colors.secondary}`), a compact model selector ("Fast" or the current mode, pill, transparent), a mic, and a **filled ink circle** for voice or send. On dark home the field is charcoal on black with the same anatomy. The send control is circular, never a rectangle. Do not put a border rainbow, a gradient fill, or the orange aura *inside* the field — if the aura exists it sits outside the edge.

### Buttons

Primary is an ink pill with white 14px/500 label, padding `8px 16px`, height about 36px. Secondary is paper (or transparent on dark) with a 1px hairline and ink label — same pill, same type. Ghost is mute text for tertiary actions (sidebar utilities, answer tools). There is no blue primary button. On dark, the filled action inverts: white pill, ink label, used sparingly (one per view).

### Chips

Suggestion chips are `{colors.surface-chip}` pills, 14px, ink text. The model selector is a transparent pill with a hairline or no fill, label weight 500. Do not turn chips into outlined cards.

### Answer row

Body type on the canvas. Actions (copy, retry, like) are 16–20px monoline icons in `{colors.secondary}`, sitting in a row with `{spacing.sm}` gaps, under the answer — never a toolbar that boxes the text. Follow-up suggestions reuse the chip.

### Sidebar

Narrow rail, same canvas as the page (do not gray the whole sidebar into a different product). Items are 14px, radius 12px, padding `8px 12px`. Hover is a surface shift (`surface-chip` on light, white at about 6% on dark), not a colored selection bar. The active chat is ink at full strength; inactive titles may drop to secondary.

### Plan card

Dark panel `#262626`, radius 24px, padding 24px, 1px quiet outline. White price and name, muted gray feature lines, one pill CTA. Cards in a row share a height. Emphasize at most one plan, with a restrained treatment — not a saturated fill.

### Callout

Sits under the composer and must not become a second hero. Title, one line, optional compact tag, one action. Hairline, radius 16px, low density.

### Icons

Monoline, outline, about **1.5px** stroke, sizes **16 / 20 / 24**. Color follows the text role (ink or mute), never the orange, never the link blue. The mark is the Grok slash-circle; do not redraw it as a chat bubble, a sparkle, or a robot.

### Dark-mode rule

Invert paper and ink. Do not invert the orange into a blue, and do not invent a dark-mode accent. `{colors.primary}` becomes the text color `#FCFCFC` on dark surfaces; filled controls become white-on-ink. Tokens above name the light-workspace defaults; dark uses `canvas-dark`, `on-dark`, `on-dark-muted`, and `panel`.

## Do's and Don'ts

**Do**

- Keep one task on screen. Center the composer. Leave the field empty.
- Set Universal Sans (or Inter / Geist) at weight 400/500 with `-0.006em` tracking.
- Use ink pills and hairline pills only. Radius is pill for controls, 16–28px for surfaces.
- Separate surfaces by a 1px hairline or a one-step gray, not by drop shadow.
- Use orange (`#FF6A3D` / `#FF6B35`) as a rare edge aura or a single promotional word.
- Keep answer actions smaller and quieter than the answer.
- Use sentence case and short labels.

**Don't**

- Don't put orange, blue, or a gradient on buttons, the logo, or large surfaces.
- Don't import the x.ai marketing system: no 96px headlines, no Geist Mono eyebrows, no uppercase tracked labels, no brutalist terminal chrome.
- Don't add a second accent, an illustration style, or a sparkle motif.
- Don't square corners on controls or harden shadows under cards.
- Don't fill the home viewport with feature grids, carousels, or onboarding cards.
- Don't drop body text below `#636363` on paper or below `#9E9E9E` on black for anything the user must read.
- Don't use emoji as icons, or Inter Display / a serif as the UI face.
- Don't let the sidebar, the callout, or the plan grid become visually louder than the composer or the answer.
