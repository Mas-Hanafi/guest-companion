---
name: Guest Companion (Villa Senja)
description: Kaca Senja, a premium glass theme over a dusk sky for a room-service request page that guests open from a QR code.
colors:
  ink-pagi: "#0e1433"
  ink-soft-pagi: "#343c6b"
  accent-pagi: "#1e2a63"
  madder-pagi: "#b53a26"
  sky-wash-pagi: "#eceffb"
  glass-solid-pagi: "#f7f5f1"
  sun-glow: "#ffc46e"
  ink-senja: "#f4f2ea"
  ink-soft-senja: "#c9cce6"
  accent-senja: "#f0c14b"
  madder-senja: "#ff8a73"
  sky-top-senja: "#151b4f"
  sky-bottom-senja: "#070a22"
  glass-solid-senja: "#151b4f"
  fill-violet: "#8a63d2"
  fill-indigo: "#2c3c93"
typography:
  display:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.5
rounded:
  control: "12px"
  bar: "16px"
  sheet: "24px"
  pill: "999px"
spacing:
  gutter: "16px"
  row-y: "20px"
  panel: "20px"
  sheet: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent-pagi}"
    textColor: "{colors.ink-senja}"
    typography: "{typography.title}"
    rounded: "{rounded.control}"
    height: "56px"
  button-primary-senja:
    backgroundColor: "{colors.accent-senja}"
    textColor: "{colors.sky-bottom-senja}"
    rounded: "{rounded.control}"
    height: "56px"
  stepper-button:
    textColor: "{colors.ink-pagi}"
    rounded: "{rounded.control}"
    size: "56px"
  glass-sheet:
    rounded: "{rounded.sheet}"
    padding: "24px"
  glass-bar:
    rounded: "{rounded.bar}"
    height: "64px"
---

# Design System: Guest Companion (Villa Senja)

## Overview

**Creative North Star: "Kaca Senja"**

A pane of glass held up to a dusk sky. The page is the sky, a fixed, still wash of indigo, ember and gold painted from gradients alone, and every working surface is frosted glass laid over it. The theme was pinned by the user in their own words (a premium look built on a glass theme). It is a new world, not a descendant of any earlier direction. Only one thing carries over from before: a thin songket ribbon, the "weave", at the foot of the top bar.

The system is calm, large and quiet. Text is set big for guests of every age who are standing in a room with a phone. Dark is the default mood (the dusk, "senja", scheme follows the device when the guest is in the room at night); light is a morning, "pagi", scheme of the same sky. Depth comes from blur, a bright top edge and a soft long shadow, never from heavy borders or hard shadows.

**Key Characteristics:**
- One fixed, static sky layer behind everything; no animation on it.
- Glass is rationed: top bar, service sheet (and status sheet, admin filter and table sheets), and the status tubes.
- Large type (18px base) and large touch targets (56px primary, 48px minimum).
- Two schemes, light "pagi" and dark "senja", switched by `prefers-color-scheme`; components only read semantic tokens.
- Status never rests on color alone: every state has a distinct mark and a text label.

## Colors

A deep dusk indigo and a lamp-gold, over a sky that warms from ember at one edge to violet-indigo at the other.

### Primary
- **Dusk Indigo** (#1e2a63): The pagi accent and primary button ground (a vertical gradient from #2c3c93 to #1e2a63), icons, focus ring and selection. Text on it is Lantern Cream (#f4f2ea in pagi buttons).
- **Lamp Gold** (#f0c14b): The senja accent. It becomes the focus ring, caret, selection, tab ink and, as a gradient (#f6c957 to #e2a928), the primary button, with Night Ink (#1a1030) lettering.

### Secondary
- **Madder Red** (#b53a26 in pagi, #ff8a73 in senja): Errors, the failed tracker step, the "Telat" (late) warning in admin. Always paired with a mark and words, and the one non-neutral voice that is not the accent.

### Tertiary
- **Tube Glow** (a gradient from #2c3c93 to #8a63d2 in pagi; from #f0b93a to #e0644f in senja): Only the filled status tube.

### Neutral
- **Night Ink** (#0e1433) and **Soft Night Ink** (#343c6b): pagi text and secondary text.
- **Lantern Cream** (#f4f2ea) and **Pale Lavender Ink** (#c9cce6): senja text and secondary text.
- **Morning Sky** (#eceffb to #e4e7f4): the pagi sky base. **Deep Dusk** (#151b4f through #0b1030 to #070a22): the senja sky base.
- **Sun Glow** (#ffc46e at 80% in pagi; #f0b93a at 50% in senja), **Ember** and **Deep Violet** radial pools: the warm and cool light painted into the sky layer.
- **Solid Glass** (#f7f5f1 pagi, #151b4f senja): the opaque fallback for glass when blur is unsupported or transparency reduction is requested, and the selection text color.
- Glass tints, borders, edges, highlights, dividers and panel fills are translucent white or ink rules defined as tokens in `globals.css`; they are not separate palette colors.

### Named Rules
**The Semantic Token Rule.** Components never use raw hex. They read `ink`, `ink-soft`, `accent`, `madder`, `control` and the glass tokens, which is what lets both schemes work with no per-component branching.

**The One Warm Voice Rule.** Warmth (gold, ember) is the accent in senja and the sky in pagi. Madder red is reserved for failure and lateness; never use it decoratively.

## Typography

**Display Font:** Bricolage Grotesque (with ui-sans-serif, system-ui)
**Body Font:** Atkinson Hyperlegible Next (with ui-sans-serif, system-ui)

**Character:** A warm, slightly quirky grotesque for room number, headings and button labels, over a face designed for legibility for body copy and form text. Both are self-hosted variable fonts (weights 200 to 800, Latin subset, `font-display: swap`).

### Hierarchy
- **Display** (800, 2.5rem, line-height 1): the room number ("Kamar 12") at the top of the guest page.
- **Headline** (800, 2rem, 1.25): page and status titles.
- **Title** (700, 1.4rem, 1.25): service row names; primary button labels at 1.25rem/700.
- **Body** (400, 1.125rem, 1.5): hints, notes, form text. Secondary copy uses Soft ink, never below 1rem in admin tables.
- **Label** (700, 1.125rem): form labels, status step names (Display face at 1.25rem/700). Admin column headings are 0.875rem/700 in soft ink.

### Named Rules
**The Reading Size Rule.** Body copy is never below 18px on the guest surface. Large size is the accessibility strategy, not a stylistic choice.

**The Display-For-Action Rule.** Bricolage carries names, numbers and verbs (room, headings, buttons, step names); Atkinson carries everything the guest reads or types.

## Layout

A single centered column on the guest surface (max width 36rem, 16px side gutters), one task per screen: pick, send, watch status. The admin surface widens the same pattern to a 72rem column. The top bar sits 12px from the top edge as a floating glass strip, not a full-bleed header.

Spacing rhythm is generous and vertical: service rows are at least 88px tall with 20px vertical padding; expanded forms use 20px padding and 20px gaps; sheets use 24px padding. Dividers between service rows are hairlines inside the glass sheet.

Responsive: the admin log table collapses to stacked label-value rows below the `sm` breakpoint (labels come from `data-label`, headings go screen-reader-only). Admin filters become a single column on narrow screens and a four-column grid from `sm` up.

## Elevation & Depth

Depth is optical, not structural: blur plus a lit top edge. Glass surfaces are `backdrop-filter: blur(22px) saturate(160%)` over a faint top sheen gradient, with a 1px bright border, an inset 1px top highlight and an inset 1px edge line, and one long soft shadow.

### Shadow Vocabulary
- **Glass lift** (`box-shadow: 0 14px 34px -10px var(--glass-shadow), inset 0 1px 0 var(--glass-highlight), inset 0 0 0 1px var(--glass-edge)`): the top bar and sheets (`.glass`, `.glass-strong`).
- **Button lift** (`box-shadow: 0 8px 20px -8px var(--glass-shadow), inset 0 1px 0 rgba(255,255,255,0.35)`): the primary button.
- **Tube well** (`inset 0 2px 4px rgba(0,0,0,0.18), inset 0 -1px 0 var(--glass-highlight)`): the recessed status tube; its fill adds `0 4px 14px var(--fill-glow)`.

### Named Rules
**The Three Panes Rule.** Glass appears on the top bar, the content sheet (service list, status, invalid-QR notice, admin table and filter bar) and the status tubes. Nothing else is frosted; controls inside a sheet use a plain translucent `control` fill, not nested glass.

**The Solid Fallback Rule.** Without `backdrop-filter` support, or under `prefers-reduced-transparency: reduce`, glass becomes the opaque Solid Glass color with no blur. Content must stay legible in that state.

**The Soft Shadow Rule.** Shadows are long, blurred and tinted by the sky. No hard offset shadows.

## Shapes

Generously rounded, and consistent by role: 16px for the top bar, 24px for sheets, 12px for controls and buttons, fully round (999px) for the status tubes and the language pill. The weave ribbon at the base of the top bar is the only patterned element: 8px tall, a small interlocking diamond tile in Sun Glow and Madder over the dark base, clipped by the bar's rounded corners.

## Components

### Buttons
- **Shape:** 12px radius, 56px tall at full width for primary actions, 48px for secondary.
- **Primary:** a vertical indigo gradient (pagi) or gold gradient (senja) with display-face 1.25rem/700 label and Button lift. Hover lightens the gradient; active nudges down 1px with a 0.995 scale; disabled drops to 60% opacity.
- **Secondary / Ghost:** a translucent `control` fill with a 1px control border (admin links, language pill), or an underlined text-only Cancel at 1.125rem/600.
- **Focus:** a 3px solid outline in the accent color, offset 3px, on every element.

### Service Row (accordion)
A full-width button, minimum 88px tall: 34px icon in the accent color, a Title name over a Body hint in soft ink, and a chevron that rotates 90 degrees when open (200ms, none under reduced motion). Rows sit in a single glass sheet separated by hairlines.

### Request Form (open row)
An inset panel (translucent panel fill, 1px divider border, 16px radius) holding the quantity stepper for towels, a note textarea (3 rows, 200 character cap with a live counter) and the Send and Cancel buttons. Room service marks its note as required and focuses it on a failed submit.

### Quantity Stepper
Two 56px square 12px-radius buttons (minus, plus) flanking a large tabular numeral in the display face (2.25rem, 800). The ends disable at 1 and 5.

### Inputs / Fields
12px radius, 1px control border in the accent family, translucent `control` fill, 1.125rem text, soft-ink placeholder. Focus shifts the border to the accent; invalid state is reported with madder text and an alert role. Admin selects are 48px tall.

### Status Tracker (signature)
A vertical list of three steps (sent, accepted, done). Each has a 28px mark (check, dot, ring or cross) in a fixed cell, a display-face step name with a screen-reader state, and a glass "tube" 16px tall beneath it. The tube fill is a clipped gradient that animates left to right over 800ms on a long ease-out; "current" fills 45%, "complete" fills fully, "failed" turns the tube border madder. Under reduced motion the fill appears without transition.

### Top Bar
A floating glass strip (64px minimum) holding the property name in the display face (1.125rem/600) and an optional right-aligned action, with the weave ribbon at its base.

### Admin Table
Inside a strong glass sheet: hairline row dividers, 1rem cell text, tabular numerals for time and wait, status as mark plus word, lateness as a warning icon plus "Telat" in madder. Print view (QR sheet) drops the sky and glass for white paper, black text, 1px black card borders, two columns, and cards that never split across pages.

## Do's and Don'ts

### Do:
- **Do** read color only through semantic tokens so both pagi and senja render correctly.
- **Do** keep body text at 18px or larger on the guest surface and primary targets at 56px.
- **Do** pair every status and error color with a mark and a text label.
- **Do** keep the sky layer fixed and static, painted from gradients.
- **Do** provide the solid fallback for glass, and a reduced-motion path for the tube fill, chevron and button transitions.
- **Do** keep admin and print surfaces inside the same world: same glass, same tokens, white-paper override only for print.

### Don't:
- **Don't** add glass to a fourth kind of surface, or nest glass inside glass.
- **Don't** use hard offset shadows or heavy outlines for depth.
- **Don't** use madder red as decoration; it means failure or lateness.
- **Don't** introduce a third typeface or swap in a system display face.
- **Don't** animate the sky, or add motion beyond the tube fill, chevron turn and press feedback.
- **Don't** show department labels in the guest UI (removed in the finish review); department appears only in admin.
- **Don't** rely on color alone, or on blur alone, to carry meaning or contrast.
