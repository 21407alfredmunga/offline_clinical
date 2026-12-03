---
name: Clinic Edge
description: Offline-first clinical workspace for nurses and clinical officers in Kenyan primary-care clinics.
colors:
  ocean-blue: "#1d4e89"
  sky-page: "#d6e4f5"
  rail-blue: "#eaf1fb"
  accent-tint: "#dce8f7"
  card-white: "#ffffff"
  hairline: "#c5d6ec"
  input-stroke: "#7a8594"
  ink: "#14181b"
  muted-ink: "#5b6470"
  danger-red: "#b3122b"
  danger-wash: "#fde8eb"
  next-yellow: "#f5c400"
  ok-green: "#1e7a4f"
  warn-amber-ink: "#7a4e00"
  warn-wash: "#fff1c7"
  neutral-wash: "#e6eaef"
  avatar-blue: "#cfe0f7"
  avatar-green: "#d5eedd"
  avatar-amber: "#fde7c2"
  avatar-violet: "#e5dcf7"
  avatar-rose: "#f8d9e2"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
  headline:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.33
  title:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
  title-sm:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.55
  body:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  body-sm:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "0.05em"
  badge:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 800
    lineHeight: 1.33
    letterSpacing: "0.025em"
rounded:
  badge: "4px"
  panel: "10px"
  mark: "10px"
  control: "14px"
  avatar: "16px"
  card: "20px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ocean-blue}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.accent-tint}"
  button-ghost:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-next:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  input:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "48px"
  card:
    backgroundColor: "{colors.card-white}"
    rounded: "{rounded.card}"
    padding: "20px"
  chart-panel:
    backgroundColor: "{colors.card-white}"
    rounded: "{rounded.panel}"
  chip:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  chip-danger:
    backgroundColor: "{colors.danger-wash}"
    textColor: "{colors.danger-red}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  badge-danger:
    backgroundColor: "{colors.danger-wash}"
    textColor: "{colors.danger-red}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "4px 8px"
  badge-warning:
    backgroundColor: "{colors.warn-wash}"
    textColor: "{colors.warn-amber-ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "4px 8px"
  badge-neutral:
    backgroundColor: "{colors.neutral-wash}"
    textColor: "{colors.ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "4px 8px"
  badge-muted:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "4px 8px"
  badge-ok:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ok-green}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "4px 8px"
  next-step-bar:
    backgroundColor: "{colors.next-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  next-step-card:
    backgroundColor: "{colors.next-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "20px"
  nav-item:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "44px"
  nav-item-active:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.ocean-blue}"
  rail:
    backgroundColor: "{colors.rail-blue}"
    width: "248px"
  rail-icons:
    backgroundColor: "{colors.rail-blue}"
    width: "72px"
  phone-tab-bar:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.muted-ink}"
    height: "56px"
---

# Design System: Clinic Edge

## Overview

**Creative North Star: "The Clinic Wayfinding Sign"**

Clinic Edge reads like good hospital signage: a calm sky-blue field, white surfaces that hold the facts, and three loud colours that each mean exactly one thing. Red is danger, yellow is the next step, green is saved or healthy. Everything else is ink on white or ocean blue on pale blue. A nurse with a queue of fifteen patients and a tablet in a gloved hand should find who the patient is, what is dangerous, and what to do next without reading the whole screen.

The density is Operate-mode: a persistent left rail, a patient column of hairline-divided sections, and a chart area with underline tabs. Surfaces are flat; depth comes from tone (sky page, pale rail, white card) rather than shadow. Type is the device's own system stack so the app costs nothing to load on the weakest tablet in the clinic, with tabular numerals wherever a value can change.

The system refuses the generic grey admin template and the shouting-colour dashboard. Every state is said in words and an icon as well as colour; the UI never implies saved, synced, absent or normal when that is unknown.

**Key Characteristics:**
- Sky-blue page, pale-blue rail, white surfaces; ocean blue only for active and primary.
- Three reserved signal colours: red danger, yellow next step, green OK.
- Flat, tonal layering; hairline (#c5d6ec) dividers inside white chart surfaces.
- System sans stack, tabular numerals, bold values with quiet units.
- Uppercase bold status badges that always carry text.
- Touch targets 44px minimum, 48px for primary actions and inputs.

## Colors

A cool, low-chroma blue field with three saturated signals held in reserve.

### Primary
- **Ocean Blue** (#1d4e89): primary buttons, the selected chart tab underline and label, active nav text, the "CE" brand mark, user avatar, focus ring, caret and text-selection tint. Also the full-bleed left panel of the login screen. Never decorative fill elsewhere.

### Secondary
- **Accent Tint** (#dce8f7): hover and current-page fill for nav items, recents and secondary buttons; chip background; recent-patient initials disc; info banner tone.

### Signal
- **Danger Red** (#b3122b) on **Danger Wash** (#fde8eb): allergies and red flags that are present, the critical safety band, active/high badges, node-unreachable banner, form error box.
- **Next Yellow** (#f5c400): the NEXT STEP bar or card only, at full strength. At 20-30% it tints the node-warning banner and the "next step" hint on patient rows.
- **OK Green** (#1e7a4f): the online status dot and the outlined SAVED badge. Never a fill.
- **Warn Amber Ink** (#7a4e00) on **Warn Wash** (#fff1c7): STALE badges and the offline/attention status dot.

### Neutral
- **Sky Page** (#d6e4f5): page background behind everything, and the drawer background.
- **Rail Blue** (#eaf1fb): left rail (full and icon-only).
- **Card White** (#ffffff): cards, chart column, chart panels, inputs, phone tab bar.
- **Hairline** (#c5d6ec): every border and divider; the default `border` colour.
- **Input Stroke** (#7a8594): input outlines and the muted (NOT RECORDED) badge outline, dark enough for 3:1 non-text contrast.
- **Ink** (#14181b): body text; also the fill of the button on the yellow next-step sign.
- **Muted Ink** (#5b6470): secondary text, labels in fact rows, inactive tabs.
- **Neutral Wash** (#e6eaef): CONFIRMED ABSENT and PHASE 2 badges.
- **Avatar tints** (#cfe0f7, #d5eedd, #fde7c2, #e5dcf7, #f8d9e2): patient initials avatars, chosen by a hash of the patient id; ink text passes 4.5:1 on each.

### Named Rules
**The One Meaning Rule.** Red means danger, yellow means act now, green means saved or healthy. None of the three is used for decoration, branding or emphasis, and none appears without its text label and icon.

**The Blue Is Position Rule.** Ocean blue marks where you are and the one primary action; it does not decorate headings, borders or icons at rest.

## Typography

**Body Font:** system stack (`ui-sans-serif, system-ui, sans-serif`), no web font.
**Display Font:** the same stack, bold.

**Character:** Plain, native and fast. Hierarchy is carried by weight and size, not by a second family, and numerals are tabular so ages, IDs, weights and times line up.

### Hierarchy
- **Display** (700, 36px, 1.25): the login panel headline only.
- **Headline** (600, 24px): page titles (workspace landing, Sign in, Locked).
- **Title** (600-700, 20px): patient name in the identity block, next-step card heading.
- **Title Small** (600, 18px): card titles (Find patient, Recent), drawer title.
- **Body** (400, 16px): chart column facts, safety text, inputs, panel copy.
- **Body Small** (400-600, 14px): rail items, secondary rows, banners, metadata.
- **Label** (700, 12px, 0.05em, uppercase): section headings in the rail (RECENT, WORKSPACE) and the patient column (ALLERGIES, RED FLAGS, RECORD).
- **Badge** (800, 12px, 0.025em, uppercase): StatusBadge text.

### Named Rules
**The Bold Value, Quiet Unit Rule.** Values are bold ink ("62"), units and freshness are regular weight or muted ("kg", "just now").

**The Tabular Rule.** Any changing number (age, DOB, clinic ID, weight, counts, sync times) uses `tabular-nums`.

## Layout

Three shells by width, switched in JavaScript at the same breakpoints:
- **≥1024px:** full rail 248px (15.5rem) on Rail Blue with logo, Find patient, Recent, Workspace nav, then status, Solo shift, Lock and user at the bottom.
- **768-1023px:** icon rail 72px (4.5rem); every rail function stays as icon plus a one-word visible label.
- **<768px:** no rail; fixed white bottom tab bar (Patients, Queue, Emergency, More), 56px tabs, with safe-area padding below content.

Main content has 16px padding. The patient page at ≥768px is one bordered, 10px-radius frame filling the viewport height: a white patient column (320px, 340px at ≥1024px) with hairline-divided sections (20px × 12px padding), and the chart area to its right (tabs, next-step bar, Today panel, 16px gaps). On phones the patient page goes edge to edge: compact header, always-visible alerts strip, tabs, next-step card, and one divided facts list on the sky page.

Login at ≥1024px splits 1.1fr / 1fr: ocean-blue story panel left, sign-in card right; below 1024px it is the brand header and card only. Spacing follows a 4px base; 4/8/12/16/20/24 cover nearly everything.

## Elevation & Depth

Flat by default, layered by tone: sky page, rail blue, white surface. Separation inside a surface uses 1px hairline dividers, not shadow. The drawer and modals sit over a 40% black backdrop.

### Shadow Vocabulary
- **Lift** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): only the sign-in/lock card and the workspace landing links, both floating on the bare page.

### Named Rules
**The Tone Not Shadow Rule.** Chart surfaces, rail, cards and badges carry no shadow; a new surface earns separation from tone or a hairline first.

## Shapes

Radius signals scale. Status badges are near-square (4px) so they read as labels, not buttons. Chart frames, the today panel and the next-step bar use 10px. Buttons, inputs, nav items and patient rows use 14px. Free-standing cards on the page (search card, next-step card, sign-in card) use 20px. Chips, sync pills, status dots and person avatars in lists are full pills or circles; the identity-block avatar is a 16px rounded square. The "CE" brand mark is a 10px rounded square in ocean blue.

## Components

### Buttons
- **Shape:** gently rounded (14px).
- **Primary:** ocean blue, white semibold text, 48px tall, 20px side padding; hover drops to 90% opacity.
- **Secondary:** white with hairline border, 44px tall, 14px medium text; hover fills accent tint.
- **Ghost:** no fill or border; hover fills accent tint.
- **Next-step action:** ink fill, white text, trailing arrow, 48px; lives only on the yellow sign.
- **Focus:** 2px ocean-blue outline, 2px offset, on every interactive element.

### Status Badges
- **Style:** 4px radius, 4px × 8px padding, 12px extrabold uppercase. Tones: danger (wash + red), warning (amber wash + amber ink), neutral (grey wash), muted (white, input-stroke outline, muted ink), ok (white, green outline and text).
- **Rule:** a badge always carries words (ACTIVE · HIGH, STALE, NOT RECORDED, CONFIRMED ABSENT, SAVED, PHASE 2).

### Chips and Pills
- **Chip:** full pill, accent tint, 14px semibold; danger variant on danger wash with red text and an icon.
- **Sync pill:** full pill, hairline outline, icon + text; warn state gets a yellow outline and 25% yellow fill.

### Cards / Containers
- **Page card:** white, 20px radius, 20px padding, no border, no shadow.
- **Chart panel:** white, 10px radius, hairline border, title row divided by a hairline.
- **Drawer sections:** white list with hairline dividers inside the sky-page drawer; slides from the right at desktop, from the bottom (85vh max) on phones.

### Inputs / Fields
- **Style:** white, 1px input-stroke border, 14px radius, 48px tall, 16px text; label above in 14px medium.
- **Focus:** 2px ocean-blue outline with offset; ocean-blue caret.
- **Error:** danger-wash box with red medium text beneath the field group.

### Navigation
- **Full rail:** 44-48px items, 14px radius, semibold; current page fills accent tint with ocean-blue text. The current recent patient also gets a 2px inset ocean-blue outline (you-are-here).
- **Icon rail:** 56px tiles with 20px icon and 12px label; same active treatment.
- **Phone tab bar:** white, top hairline, muted ink tabs that turn ocean blue when current.
- **Chart tabs:** underline tabs (2px bottom border) in ocean blue when selected; unavailable tabs are muted with a PHASE 2 neutral badge on tablet/desktop and a single note line on phones.

### Next Step Sign (signature)
The yellow wayfinding sign: a full-width bar (10px radius) in the chart area, or a 20px-radius card on phones and the profile header. Bold ink heading names the action and the reason; one ink button opens it. Only one per screen.

### Patient Column (signature)
White column of uppercase-labelled sections (ALLERGIES, RED FLAGS, PREGNANCY & WEIGHT, PROBLEMS, RECORD) with counts at right, fact rows of muted label and bold value, and a StatusBadge per item. Present allergies and red flags are set in red semibold.

### Node Status
Healthy: a quiet 10px dot with "Online" / "Clinic node OK" in 12px semibold muted text. Problems: a full-width banner under the top edge in info (accent tint), warning (30% yellow) or danger (wash, red, bold) tone with icon and text.

## Do's and Don'ts

### Do:
- **Do** keep red (#b3122b), yellow (#f5c400) and green (#1e7a4f) to their single meanings, always paired with text and an icon.
- **Do** use ocean blue (#1d4e89) only for the current location, the primary action, focus and the brand mark.
- **Do** separate content inside white chart surfaces with 1px #c5d6ec hairlines.
- **Do** label every state with a StatusBadge of 12px extrabold uppercase text and 4px × 8px padding.
- **Do** keep touch targets at 44px minimum and 48px for primary buttons and inputs.
- **Do** set changing numbers in tabular numerals, values bold and units quiet.
- **Do** show honest empty states ("Nothing recorded for today yet") rather than invented data.

### Don't:
- **Don't** use colour alone for any state.
- **Don't** add shadows to chart surfaces, rail items or badges; the Lift shadow is for cards floating on the bare page.
- **Don't** put a full-width status banner on screen when the node and hub are healthy.
- **Don't** use yellow for anything except the next step and its warning tints.
- **Don't** load a web font; the system stack is part of working on the weakest device.
- **Don't** store or cache patient data in the browser to support any visual feature.
