---
name: Remedi Design System
description: >
  A dispensing label and its package insert: white label stock on a cool
  counter grey, near-black ink for type, rules and the one action, and three
  auxiliary-sticker colours that each mean one Replacement Type. Public Sans
  for reading, IBM Plex Mono for figures. Light and dark share every token name.
colors:
  # Surfaces. Light value first; the `-dark` sibling is the same token under `.dark`.
  background: "#f3f5f6"
  background-dark: "#0f1214"
  foreground: "#16191d"
  foreground-dark: "#e6e9eb"
  card: "#ffffff"
  card-dark: "#171b1e"
  muted: "#eceef0"
  muted-dark: "#1b1f22"
  muted-foreground: "#545d65"
  muted-foreground-dark: "#9aa3aa"
  secondary: "#e7eaec"
  secondary-dark: "#1f2427"
  accent: "#e7eaec"
  accent-dark: "#22272b"
  # The action colour is the ink itself
  primary: "#16191d"
  primary-dark: "#e6e9eb"
  primary-foreground: "#ffffff"
  primary-foreground-dark: "#0f1214"
  # Rules
  border: "rgba(22, 25, 29, 0.14)"
  border-dark: "rgba(230, 233, 235, 0.12)"
  border-strong: "rgba(22, 25, 29, 0.32)"
  border-strong-dark: "rgba(230, 233, 235, 0.28)"
  input: "rgba(22, 25, 29, 0.22)"
  input-dark: "rgba(230, 233, 235, 0.2)"
  ring: "rgba(22, 25, 29, 0.5)"
  ring-dark: "rgba(230, 233, 235, 0.55)"
  # Replacement Type stickers: the same fills, printed in ink, in both themes
  label-similar: "#f2c94c"
  label-complementary: "#9ccbeb"
  label-supportive: "#d5ccec"
  label-ink: "#16191d"
  label-edge: "rgba(22, 25, 29, 0.28)"
  label-edge-dark: "rgba(0, 0, 0, 0.4)"
  # Semantic status. `success` is the only green.
  destructive: "#b3372b"
  destructive-dark: "#e0675a"
  destructive-foreground: "#ffffff"
  destructive-foreground-dark: "#140807"
  warning: "#9a6a12"
  warning-dark: "#e0b15a"
  success: "#1f6b45"
  success-dark: "#4fc07c"
  info: "#35618f"
  info-dark: "#7fa9d6"
  # The paid tier's ochre, and its tinted surface
  premium: "#8a5a14"
  premium-dark: "#e3b45f"
  premium-surface: "#fbf3e2"
  premium-surface-dark: "rgba(227, 180, 95, 0.12)"
  # Charts: green, blue, ochre, red, grey
  chart-1: "#1f6b45"
  chart-1-dark: "#4fc07c"
  chart-2: "#35618f"
  chart-2-dark: "#7fa9d6"
  chart-3: "#9a6a12"
  chart-3-dark: "#e0b15a"
  chart-4: "#b3372b"
  chart-4-dark: "#e0675a"
  chart-5: "#545d65"
  chart-5-dark: "#9aa3aa"
  # The Open Graph card's two-stop green, rendered by next/og where CSS
  # variables do not exist. Not for UI; the favicon now uses `foreground`.
  icon-deep: "#1e6b38"
  icon-bright: "#2d8a4e"
typography:
  display:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 6vw, 3.5rem)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  heading-1:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.035em"
  heading-2:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  heading-3:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body-lg:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "0"
  body:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
  nav:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  body-sm:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "0"
  caption:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
  eyebrow:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0.14em"
  label:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0.02em"
  data:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
  # The full size ramp the utilities draw from (Tailwind's default steps plus
  # the two custom steps above: 11px mono labels and 15px nav/link text).
  scale:
    label: "0.6875rem"
    xs: "0.75rem"
    sm: "0.875rem"
    nav: "0.9375rem"
    base: "1rem"
    lg: "1.125rem"
    xl: "1.25rem"
    2xl: "1.5rem"
    3xl: "1.875rem"
    4xl: "2.25rem"
    5xl: "3rem"
    6xl: "3.75rem"
rounded:
  sm: "0px"
  md: "2px"
  lg: "4px"
  xl: "8px"
  2xl: "12px"
  3xl: "16px"
  4xl: "20px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
  4xl: "96px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "rgba(22, 25, 29, 0.9)"
    textColor: "{colors.primary-foreground}"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
  button-secondary:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.foreground}"
  button-tonal:
    backgroundColor: "rgba(22, 25, 29, 0.05)"
    textColor: "{colors.primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-tonal-hover:
    backgroundColor: "rgba(22, 25, 29, 0.1)"
    textColor: "{colors.primary}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    typography: "{typography.body-sm}"
  button-lg:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "44px"
  button-sm:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.caption}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
  input-search:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.nav}"
    rounded: "{rounded.md}"
    padding: "8px 112px 8px 40px"
    height: "48px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "20px"
  badge:
    backgroundColor: "rgba(22, 25, 29, 0.1)"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge-secondary:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge-destructive:
    backgroundColor: "rgba(179, 55, 43, 0.1)"
    textColor: "{colors.destructive}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge-outline:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  alert:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  alert-warning:
    backgroundColor: "rgba(154, 106, 18, 0.05)"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  alert-destructive:
    backgroundColor: "rgba(179, 55, 43, 0.05)"
    textColor: "{colors.destructive}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  eyebrow:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    typography: "{typography.eyebrow}"
  eyebrow-muted:
    backgroundColor: "transparent"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.eyebrow}"
  premium-chip:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  replacement-type-chip:
    backgroundColor: "{colors.label-similar}"
    textColor: "{colors.label-ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  header:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.nav}"
    height: "56px"
---

# Design System: Remedi

## Overview

**Creative North Star: "The Dispensing Label"**

Remedi answers one anxious question, usually on a phone right after a pharmacy
visit: what can I safely take beside this? So the page borrows the two
documents that person is already holding. The interface is the **label**:
white stock (`card`) on a cool counter grey (`background`), set in near-black
ink (`foreground`), ruled off in visible rules (`border`, `border-strong`). The
long-form sections are the **package insert**: side headings in a left column,
plain paragraphs beside them, and the disclaimer set like a boxed warning.

Colour is spent on one idea. A pharmacist sticks bright auxiliary labels on a
bottle, printed in black, each meaning one thing; Remedi has three, one per
Replacement Type: **Similar use** (`label-similar`, caution yellow),
**Complementary** (`label-complementary`, dispensing blue) and **Supportive**
(`label-supportive`, lilac). They appear as the chip on every result and as the
band along a result card's top edge, and nowhere else. The action colour is the
ink itself, like a label printer's. Ochre (`premium`) still means the paid
tier, and the status set (`warning`, `destructive`, `info`, `success`) still
carries safety language. Nothing else is coloured.

There is no gradient on a normal page, no glow, no dot grid and no decorative
blob. Depth is a rule. Corners are nearly square (2 to 4px), because labels are
die-cut, not pill-shaped.

**Key Characteristics:**

- White label stock on a cool counter grey; ink for type, rules and the action
- Three sticker fills, one per Replacement Type, printed in ink in both themes
- Visible rules instead of shadows; a 2px ink box only for the disclaimer
- Public Sans for every sentence, IBM Plex Mono for figures
- The wordmark is a two-cell label: an ink cell holding a drawn prescription
  sign, then "Remedi"
- Light and dark share every token name; components never branch on theme

## Colors

Every colour is a CSS custom property on `:root` and `.dark`, mapped into
Tailwind 4 through `@theme inline` as `--color-*`, so utilities such as
`bg-background`, `bg-label-similar` and `border-border-strong` re-skin without
edits. The frontmatter is normative; this section names the roles.

### Primary

- **Ink** (`foreground` and `primary`, `#16191d`; `#e6e9eb` in dark): headings,
  body, the wordmark, the primary button fill, the focus outline and, at low
  alpha, every rule (`border` is ink at 14%, `border-strong` at 32%).

### The Replacement Type stickers

- **Similar use** (`label-similar`, `#f2c94c`): the strongest and rarest
  claim, so it gets the caution colour.
- **Complementary** (`label-complementary`, `#9ccbeb`): used alongside, never
  instead.
- **Supportive** (`label-supportive`, `#d5ccec`): general support only.

Each is printed in `label-ink` (`#16191d`) in both themes, which clears 9:1 on
every fill, with a `label-edge` rule so a fill holds its shape on white. They
come from `lib/replacement-type.ts` (`badgeClassName`, `bandClassName`), so the
chip, the result card's band and the home page's example cannot disagree.

### Secondary

- **Premium Ochre** (`premium`, `#8a5a14`; `#e3b45f` in dark) with its tinted
  surface (`premium-surface`, `#fbf3e2`): the paid tier and nothing else.

### Tertiary

- **Status**: `warning` (`#9a6a12`), `destructive` (`#b3372b`), `info`
  (`#35618f`), `success` (`#1f6b45`), each with a dark sibling. They appear as
  5% tints behind an alert and as 10% tints behind a badge, with the full colour
  on the icon or text. They are safety signals, never decoration.
- **Charts** (`chart-1..5`): green, blue, ochre, red, grey. Data only.
- **Open Graph mark** (`icon-deep`, `icon-bright`): literal values rendered by
  `next/og`. Not for UI.

### Neutral

- **Counter** (`background`, `#f3f5f6`): the page.
- **Label stock** (`card`, `#ffffff`; `#171b1e` in dark): every bordered
  surface, every input, the footer.
- **Well** (`muted`, `#eceef0`) and **hover wash** (`accent`, `#e7eaec`): the
  secondary button fill, the ghost hover, the tab list and skeleton bases.
- **Body grey** (`muted-foreground`, `#545d65`; `#9aa3aa` in dark): the lead
  paragraph, descriptions, footer links. The lowest grey a reader is asked to
  read.

### Named Rules

**The Sticker Rule.** `label-similar`, `label-complementary` and
`label-supportive` mean their Replacement Type and nothing else. Do not use
them for decoration, for evidence levels or for status. Evidence badges
(`lib/evidence-levels.ts`) still use Tailwind's emerald, sky, amber and stone
and should move to neutral ink before they sit beside a sticker on one screen.

**The Ink Is the Action Rule.** The primary button, the active suggestion and
the focus outline are ink. Do not introduce a brand hue for actions.

**The Ochre Is Money Rule.** `premium` and `premium-surface` mean "the paid
plan". They never decorate a free surface and are never used as a warning.

## Typography

**Display and body font:** Public Sans (variable, self-hosted from `app/fonts`,
SIL OFL)
**Figure font:** IBM Plex Mono 400 and 500 (self-hosted)

**Character:** Public Sans is the typeface of US federal sites, the plain
register of the drug label beside which Remedi is read. It carries every
sentence at 400 and every heading at 600 to 700. Plex Mono carries figures
that must line up. Both are self-hosted (`next/font/local`), exposed as
`--font-public-sans` and `--font-plex-mono`, and mapped to `font-sans` and
`font-mono`. Headings are tracked tight (`-0.02em`, `-0.035em` on `h1`) and
balanced; paragraphs are `text-wrap: pretty`.

### Hierarchy

- **Display** (700, `2.25rem` → `3.5rem` across `sm`/`md`, 1.04, `-0.035em`):
  the home hero only, all of it in ink, sized so the search card under it
  reads as the hero.
- **Heading 1** (600, `1.875rem`/`2.25rem`, `-0.035em`): page titles via
  `PageHeader`.
- **Heading 2** (600, `1.5rem`/`1.875rem`, `-0.02em`): section headings.
- **Heading 3** (600, `1rem`, 1.25): card titles and list-item titles.
- **Body LG** (400, `1.125rem`, 1.625): the hero lead.
- **Body** (400, `1rem`, 1.5): the search input and hero copy.
- **Nav** (600, `0.9375rem`, `-0.01em`): primary nav links, sidebar links, FAQ
  questions and search-result titles. The wordmark is the same size at 700.
- **Side heading** (700, `1rem`, `-0.01em`): the package-insert section
  headings in the home page's left column.
- **Body SM** (400, `0.875rem`, 1.625): the working size of the app: card
  copy, definition lists, footer links, alerts, buttons.
- **Caption** (400, `0.75rem`): metadata, disclaimers, the footer's legal line.
- **Eyebrow** (IBM Plex Mono 500, `0.6875rem`, uppercase, `+0.14em`, `primary`):
  the inner pages' section label, set with `.eyebrow`; not used on the home
  page, header or footer.
- **Label** (IBM Plex Mono 500, `0.6875rem`, `+0.02em`): badges, plan chips,
  sidebar section labels, counts.
- **Data** (IBM Plex Mono 400, `0.75rem`, tabular): numbers that must line up
  (`.tabular`): stats, prices, step numbers.

### Named Rules

**The Mono Means Fact Rule.** IBM Plex Mono is for labels, counts, prices,
codes and reference numbers. A sentence a person would say is set in Public
Sans.

**The Tracking Rule.** Headings are negative (`-0.02em`; `-0.035em` at h1),
body is neutral, and the mono eyebrow is wide (`+0.14em`) because uppercase
mono at 11px closes up without it. Nothing else is letter-spaced.

**The Two-Size Body Rule.** The hero and the search field speak at 16px; the
rest of the product works at 14px. A new surface picks one of those two, not a
value between them.

## Layout

The page is a centred column on a full-width counter. The home page sets its
hero full width, left-aligned, with the search card and the example result in
a `max-w-3xl` column; every section below it is a package-insert row: a 13rem
side heading, then the content, ruled off by `border-strong`. Public pages cap at
`max-w-5xl` (64rem) or `max-w-6xl` (72rem) with 16px side padding and 32px
from `md`; the search card and reading columns cap at `max-w-2xl` (42rem). The
header is fixed at 56px (`h-14`) and every page begins with `pt-14` to clear it.
Dashboard and admin routes add a sidebar and keep the same column.

Spacing is Tailwind's 4px scale. Card interiors are 20px (`p-5`), 24px on the
search card at `md`; control height is 36px (`h-9`), inputs 40px, the search
field 48px; section rhythm runs 48 to 64px (`py-12` / `py-16`), the hero 80 to
112px above.

Lists are hairline-ruled rather than boxed: `divide-y divide-border` with
`border-y` on the parent, and a two-column `grid-cols-[10rem_1fr]` definition
list for label/value pairs. Breakpoints are Tailwind's defaults.

## Elevation & Depth

Depth is a rule first. The base surface is the counter grey; cards sit on it
as white label stock with a 14%-ink (or 32%-ink) rule and no shadow.

### Shadow Vocabulary

- **Level 0, Flat** (1px `border`, no shadow): cards, inputs, the header, the
  footer. The default.
- **Level 1, Lift** (`.surface-hover`): on hover a card firms its border
  toward `primary`, rises 1px and casts `0 10px 30px -18px` of 35% ink.
  Transition 200ms ease.
- **Level 2, Floating** (Tailwind `shadow-md` / `shadow-lg`): popovers,
  sheets, the sticky comparison bar, modals.

Tailwind's `shadow-sm` through `shadow-2xl` are present in the code today on
about forty call sites; new surfaces should use level 0 by default and reach
for level 2 only when something genuinely floats.

### The one flourish

The home page has none. `.hero-glow`, a 44rem radial glow, survives only on
`/landing` until that page is redesigned. The `premium-gradient-band` and
`premium-gradient-panel` are ink-to-black bands reserved for plan highlights
and trial notices; they are the only gradients in the system.

### Named Rules

**The Hairline-First Rule.** A new card is a 1px `border` on `card`. Add
`.surface-hover` if it is a link. Do not add a resting shadow.

## Shapes

Die-cut, nearly square. The scale is Tailwind 4's, driven by
`--radius: 0.25rem`.

| Token  | Value         | Use                                          |
| ------ | ------------- | -------------------------------------------- |
| `sm`   | `0px`         | Stickers, badges, suggestion chips, wordmark |
| `md`   | `2px`         | Buttons, inputs, alerts                      |
| `lg`   | `4px`         | Cards, the search card, the example result   |
| `xl`   | `8px`         | Large panels, modals                         |
| `2xl`+ | `12px`–`20px` | Rare                                         |
| `full` | `9999px`      | Avatar                                       |

Borders are 1px. The two exceptions are deliberate: the 2px ink box around the
home page disclaimer (a package insert's boxed warning) and the 4px sticker
band along the top edge of a result card. There are no accent borders on a
card's left edge.

## Components

Controls are quiet, hairlined and instant: every state change is a colour
transition, nothing scales or glows. Focus is a 2px ink outline offset 2px
(global `*:focus-visible`), or a 2px `ring` at 50% ink on buttons.

### Buttons

- **Shape:** 2px corners, 36px tall, 16px horizontal padding, 14px weight 500;
  `sm` 32px / 12px text; `lg` 44px / 24px padding; `icon` 36px square.
- **Primary:** `primary` fill, white text; hover 90%. One per view.
- **Outline:** `card` fill, `border` hairline; hover firms to `border-strong`
  and takes the `muted` wash.
- **Secondary:** `muted` fill; hover to `accent`.
- **Tonal:** 5% ink fill, 25% ink border, ink text; hover 10% / 45%. The
  "soft primary" for secondary actions that still belong to the product.
- **Ghost:** transparent, `muted-foreground` text; hover `muted` wash and
  `foreground` text.
- **Destructive:** `destructive` fill, white text; hover 90%.
- **Link:** `primary` text, underline on hover at a 4px offset.
- **Disabled:** 50% opacity, pointer events off.

### Inputs / Fields

- **Style:** 2px corners, `input` rule (22% ink), `card` fill, 40px tall,
  16px text on mobile and 14px from `md`, 12px horizontal padding. Placeholder
  is `muted-foreground` at 70%.
- **Hover / Focus:** hover firms the border to `border-strong`; focus sets the
  border to 60% `primary` and a 2px ring at 15% `primary`.
- **Search field** (signature): 48px tall, 15px text, a 16px search icon at
  left, the submit button inset 6px at right, and a row of square suggestion
  chips after a plain "Try"; the active chip is solid ink.

### Cards / Containers

- **Corner Style:** 4px (`rounded-lg`).
- **Background:** `card`, 1px `border`, no shadow. Header, content and footer
  each pad 20px; the title is 16px weight 600, leading none, tight.
- **Hover:** `.surface-hover` on cards that are links.
- **Print:** the `.evidence-badge` and `.disclaimer` keep a `currentColor`
  border and lose their fill.

### Replacement Type chip and result card (signature)

- **Chip:** `ReplacementTypeBadge`, square, 1px `label-edge` rule, the label's
  sticker fill, 12px weight 600 in `label-ink`. Its accessible name carries the
  label's full caveat.
- **Result card:** a `card` with a 4px band of the same fill along its top
  edge (`bandClassName`), so the claim is visible before any word is read.
- **Home example:** a static, clearly captioned `figure` under the search,
  built from the same chip and band with values copied from the seed data
  (`lib/home-example.ts`, checked by `__tests__/lib/home-example.test.ts`).
  CSS hides it once live results render.

### Badges

- **Style:** square corners, IBM Plex Mono 11px weight 500, 2px by 6px padding.
  Default is 10% ink with a 20% ink border and ink text; `secondary`
  is the `muted` well with grey text; `destructive` is a 10% red tint;
  `outline` is a hairline with `foreground` text. The premium chip uses
  `premium-surface` and `premium` text.

### Alerts

- **Style:** 6px corners, 12px by 16px padding, 14px text, a 16px icon at
  top-left. Default is a `card` panel with an ink icon; `warning` is a 5%
  ochre tint with a 30% ochre border; `destructive` is a 5% red tint with red
  text. Alerts are how the product says "we could not check", so they are
  never hidden behind a toast.

### Header

- **Style:** fixed, 56px, solid `background`, a `border-strong` bottom rule.
  The wordmark (`components/ui/wordmark.tsx`) is a 28px two-cell label: an ink
  cell holding a drawn prescription sign, then "Remedi" at 15px weight 700,
  inside a 1.5px ink rule. Nav links are ghost-style; the compare link carries a
  count badge. Mobile collapses into a right-hand `Sheet`.

### Footer

- **Style:** `card` stock with a `border-strong` top rule; column heads are
  14px weight 600 over a rule. The legal line, the data source and the "Report
  a bug" button (the only trigger for Sentry's feedback form, shown where
  Sentry reports) share the bottom row.

### Overlays

A first visit gets exactly one: the cookie consent, a compact bar flush with
the bottom edge. The guided tour opens only from "Take the guided tour" under
How it works. The install prompt waits for a second browser session and stays
away for 30 days after "Not now" (`lib/pwa-install.ts`).

### Page header (signature)

An optional back link, an `.eyebrow`, the page title at 30px/36px weight 600,
and a one-line `muted-foreground` description, closed by a bottom hairline
with 32px below. Every public page uses it, so the rhythm is identical across
routes.

### Eyebrow

The uppercase IBM Plex Mono stamp: 11px, weight 500, `+0.14em`, in ink. Still
set with `.eyebrow` by `PageHeader` on the app's inner pages. The home page,
header and footer no longer use it; a later pass should retire it there too.

### Motion

One authored moment: above-the-fold content slides up 12px over 600ms on
`cubic-bezier(0.21, 1, 0.23, 1)` (`.reveal-up`, staggered 80ms by
`.reveal-delay-1/2/3`). It animates transform only, never opacity, so the
hero stays a Largest Contentful Paint candidate. Hover transitions are 200ms
ease. `prefers-reduced-motion` collapses everything to 0.01ms.

Two quieter follow-ons, neither above the fold: search results rise in with
`.reveal-up` staggered 60ms per card, and the home page's ruled sections use
`.reveal-on-scroll` (a CSS scroll-driven rise, 24px, with opacity, since they
are never LCP candidates). Browsers without `animation-timeline` show them
still, and reduced motion switches the scroll reveal off.

## Do's and Don'ts

### Do:

- **Do** set every sentence and heading in Public Sans, and figures that must
  line up in IBM Plex Mono.
- **Do** build a new surface as `card` with a 1px `border` and no shadow.
- **Do** spend the sticker fills only on Replacement Types, through
  `lib/replacement-type.ts`.
- **Do** keep light and dark on the same token names; never branch a component
  on theme.
- **Do** make an empty state say why it is empty (an `Alert`, not silence).
- **Do** keep body at 14px in the app and 16px in the hero and search.

### Don't:

- **Don't** introduce a brand hue for actions, or use `premium` ochre outside the paid tier.
- **Don't** add a resting shadow to a card; `.surface-hover` is the lift.
- **Don't** use Tailwind's grey palette (`gray-*`, `slate-*`, `blue-*`) or a
  literal hex in UI; every colour is a token.
- **Don't** set an accent border on a card's left edge.
- **Don't** animate opacity on above-the-fold content.
- **Don't** put a heading in the mono face.
- **Don't** open an overlay on a first visit other than the cookie bar.
