---
name: Remedi Design System
description: >
  A pharmacy counter: mint counter, white label stock, the deep green of the
  shop's fascia, and prescription-bottle amber for the one action on a screen.
  Bright auxiliary stickers carry meaning. One typeface, Anek Latin, squeezed
  for headlines. Light and dark share every token name.
source: app/globals.css
---

# Design System: Remedi

`app/globals.css` holds the values and is the source of truth. This file holds
the reasons and the rules. If they disagree, fix one of them.

## Overview

**Creative North Star: "The Pharmacy Counter"**

Remedi answers one anxious question, usually on a phone right after a pharmacy
visit: what can I take beside this? So the page looks like the place that
person has just left: a mint counter, a green sign over the door, an amber
bottle with a white label, and bright stickers a pharmacist put there on
purpose.

- **The counter** is `background` (mint). Everything rests on it.
- **Label stock** is `card` (white, no border). It lifts off the mint by colour
  alone.
- **The fascia** (`.fascia`) is the shop's sign: header, footer, dashboard
  sidebar, and at most one loud panel per page.
- **The bottle** (`.bottle-cap`, `.bottle-neck`, `.bottle-body`) appears once,
  on the home and landing pages, holding a real worked example. It is not a
  background motif.
- **Stickers** are solid fills with ink on them. They always mean something.

## Colour

| Role         | Token             | Use                                                 |
| ------------ | ----------------- | --------------------------------------------------- |
| Counter      | `background`      | the page                                            |
| Label stock  | `card`            | anything you read or fill in                        |
| Ink          | `foreground`      | text, the disclaimer's frame, input rules in heroes |
| Bottle amber | `primary`         | the main action, links in text                      |
| Fascia green | `fascia`          | header, footer, sidebar, one panel                  |
| Fern         | `ring`, `success` | focus and success only                              |
| Paid tier    | `premium`         | anything only a paid plan has                       |

### Stickers: Replacement Types

Three fills, one per Replacement Type, printed in `label-ink` in both themes
because a sticker does not change colour when the lights go down: Similar use
(`label-similar`, yellow), Complementary (`label-complementary`, blue),
Supportive (`label-supportive`, lilac). They come from
`lib/replacement-type.ts`, which also carries the sentence that limits the
claim. That sentence is printed under the label, not hidden in a tooltip.

A remedy that acts on the same thing as the searched medication gets no
Replacement Type sticker at all: it gets the caution sticker ("Same effect as
your medication", or "May interact with your medication") in the
`severity-moderate` fill, with no relevance score beside it. Same module.

### Stickers: interaction severity

One ramp from pale orange to dark red (`severity-mild` to
`severity-contraindicated`). The word is always printed as well; colour never
carries severity alone.

### Rules

- **The Sticker Rule.** Never use a sticker fill for decoration, a chart series
  or a hover.
- **The One Amber Rule.** One solid amber button per view. Other actions are
  outlined or plain underlined links.
- **The Fascia Rule.** Put `.fascia` on the container and keep using the normal
  tokens inside it: the class re-points them. Never hand-pick white text.
- No literal hex and no Tailwind palette (`gray-*`, `blue-*`) in components.
  Exceptions, because CSS variables do not reach them: `app/opengraph-image.tsx`,
  `app/icon.tsx`, `app/apple-icon.tsx`, `public/offline.html` and
  `lib/email/`.

## Typography

One variable family, **Anek Latin** (OFL, self-hosted, 53 KB), weights 400 to
800 and widths 75 to 100.

- **Headings** (`h1` to `h3`) and `.condensed` use the narrow width, 700 to 800,
  with line height near 1. Narrow type lets a drug name stay on one line on a
  phone.
- **Body** is the normal width: 16px for reading, 14px for supporting text.
- **Figures** that line up use `.tabular`.
- Sentence case everywhere. No all-caps labels, no letter-spaced eyebrows, no
  second typeface for "data".

## Layout

- Content sits in `max-w-6xl`, aligned left with the wordmark. Reading columns
  stop near 60 characters.
- The task comes first: search on the home page and dashboard, the form on the
  interaction checker.
- The remedy page is one leaflet: side headings on the left, plain paragraphs
  on the right, ruled between sections (`LeafletSection`). Not a grid of cards.
- On the home page the bottle steps aside while results load or show
  (`.home-hero:has(...)`), so answers get the width.
- Numbers mark steps only when the order matters.

## Depth and shape

No shadows at rest, no glow, no gradient. Overlays (menus, sheets, dialogs) may
cast one. Corners: 8px for panels, 4px for stickers, inputs and buttons.
Nothing is a pill. The disclaimer is the only thing in a heavy ink frame, like
a boxed warning.

## Components

- **Button:** `default` amber, `outline`, `secondary`, `ghost`, `destructive`,
  `link`. At least 36px tall, 44px for the main action on a phone.
- **Card:** white, no border, no shadow. Do not nest cards; rule sections off.
- **Badge:** a small sticker. Neutral by default.
- **ReplacementTypeBadge / EvidenceBadge:** the label and the evidence bars
  (0 to 3 filled bars plus the words).
- **Alert:** how the product says "we could not check". Never replaced by a
  toast.
- **Wordmark:** an amber cell with the prescription sign, then "Remedi" on
  white.
- **Page header:** back link, title, one sentence. No eyebrow.
- **Loading:** `Skeleton` in the shape of the page it stands in for.

## Motion

Colour transitions of 150 to 200ms. Nothing enters, slides, scales or fades in
on scroll. `prefers-reduced-motion` switches the rest off.

## Words

Say what the product knows and what it does not. No invented numbers, no
testimonials we do not have, no "most popular" unless there are sales to back
it. An empty state says why it is empty and offers the next step.

A first visit gets one overlay at most: the cookie bar.
