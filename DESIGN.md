---
name: Healthflow
description: "Guiding patients, supporting doctors — calm, source-linked medical intake"
colors:
  pine-teal: "#115e59"
  pine-teal-hover: "#134e4a"
  focus-teal: "#0f766e"
  bright-teal: "#14b8a6"
  bright-teal-hover: "#2dd4bf"
  petrol-teal: "#004349"
  signal-green: "#0cff81"
  signal-green-hover: "#46ffa6"
  signal-green-ink: "#04220f"
  forest-tile: "#062b12"
  warm-paper: "#f7f6f1"
  night-paper: "#141715"
  card: "#ffffff"
  card-night: "#1c201e"
  ink: "#12241f"
  ink-inverse: "#e8e6e1"
  stone-line: "#d6d3d1"
  stone-line-night: "#57534e"
  stone-muted: "#78716c"
  stone-muted-night: "#a8a29e"
  mint: "#ecf5f0"
  night-mint: "#141b19"
  mint-line: "#e4eae6"
  mint-line-night: "#3a403d"
  sage-muted: "#a9b5af"
  sage-inverse: "#b7cfc6"
  alert-surface: "oklch(97.1% 0.013 17.38)"
  alert-surface-night: "oklch(25.8% 0.092 26.042)"
  alert-ink: "oklch(50.5% 0.213 27.518)"
  alert-ink-night: "oklch(70.4% 0.191 22.216)"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  body:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 600
    letterSpacing: "0.14em"
  urdu:
    fontFamily: "Noto Nastaliq Urdu, Noto Naskh Arabic, Segoe UI, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 2.15
rounded:
  full: "9999px"
  card: "1.75rem"
  band: "1.5rem"
  field: "1rem"
  edge: "0.75rem"
spacing:
  container: "72rem"
  gutter: "24px"
  card: "20px"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.pine-teal}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "0.8rem 1.4rem"
  button-primary-hover:
    backgroundColor: "{colors.pine-teal-hover}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "0.8rem 1.4rem"
  button-primary-dark:
    backgroundColor: "{colors.bright-teal}"
    textColor: "#06241f"
    rounded: "{rounded.full}"
    padding: "0.8rem 1.4rem"
  button-ghost:
    backgroundColor: "{colors.card}"
    textColor: "#44403c"
    rounded: "{rounded.full}"
    padding: "0.8rem 1.4rem"
  button-accent:
    backgroundColor: "{colors.signal-green}"
    textColor: "{colors.signal-green-ink}"
    rounded: "{rounded.full}"
    padding: "0.625rem 1.25rem"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0.85rem 1rem"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "20px"
  badge:
    backgroundColor: "oklch(97% 0.001 106.424)"
    textColor: "oklch(44.4% 0.011 73.639)"
    rounded: "{rounded.full}"
    padding: "4px 10px"
---

# Design System: Healthflow

## Overview

**Creative North Star: "The Clear Channel"**

Every word travels from the patient to the doctor unaltered. The interface is a channel, not a personality: it organises, surfaces and links — it never interprets, never alarms, never overclaims. The mood is calm clinical clarity: restrained, warm, legible, and behaving like a careful clerk rather than a salesman. The visual system exists to make reported history easy to give (patient side) and easy to trust (doctor side).

Two surfaces share one brand. The working app — clinic dashboard and patient interview — sits on warm paper (`#f7f6f1`) with stone neutrals and deep teal actions; it is dense, quiet and utilitarian, speaking in `text-sm` at semibold weights. The public landing is the brand at full volume: Plus Jakarta Sans extrabold headlines on petrol-teal bands (`#004349`), electric signal-green accents (`#0cff81`), diagonal stripe motifs and lens-arc band edges. Light and dark themes are both first-class — a class-based `.dark` variant applied at first paint, with every token carrying a declared dark partner.

Confirmed visual rejections: SaaS dashboard gradients, alarmist medical red, and anything that reads as diagnostic theatre. Red exists only inside `role="alert"` surfaces. The system earns trust through provenance and restraint, not through decoration.

**Key Characteristics:**
- Warm paper and stone neutrals — never clinical blue-white
- One deep teal family as the sole action color; signal green reserved for petrol-dark surfaces
- Pill geometry for every action; generous card radius (1.75rem)
- Flat surfaces separated by 1px borders; a single two-layer contact-lift shadow on cards
- Two type registers: extrabold Jakarta display on the landing, semibold system sans at `text-sm` density in the app
- Light/dark parity everywhere — no surface exists in only one theme
- RTL-native: Nastaliq typography and mirrored spacing for Urdu and Pashto

## Colors

The palette is a warm neutral ground with one deep teal family and a single electric signal green — three hue families total, no more.

### Primary
- **Pine Teal** (`#115e59`): the app's action color — primary buttons in light theme, the browser `themeColor`. Deep enough to carry white text at AA.
- **Pine Teal Hover** (`#134e4a`): the pressed-darker state of every primary action in light theme.
- **Focus Teal** (`#0f766e`): keyboard focus rings and text selection — the brand appearing at the moment of interaction, never as a fill.
- **Bright Teal** (`#14b8a6`) / **Bright Teal Hover** (`#2dd4bf`): the dark-theme partners of Pine Teal; primary buttons flip to bright teal with deep green ink (`#06241f`) so actions stay luminous on dark surfaces.
- **Petrol Teal** (`#004349`): the brand's dark stage — landing hero, CTA bands, footer, and the open state of the FAQ. Used only on the landing.

### Secondary
- **Signal Green** (`#0cff81`) / **Signal Green Hover** (`#46ffa6`): the landing's accent — CTA buttons on petrol, marker dots, numbered discs, the open-FAQ minus glyph. High-voltage and scarce.
- **Signal Green Ink** (`#04220f`): the only text color permitted on a signal-green fill.

### Tertiary
- **Forest Tile** (`#062b12`): the non-accent landing hero tiles — a green so deep it reads as a second neutral, striped at 8% opacity.

### Neutral
- **Warm Paper** (`#f7f6f1`) / **Night Paper** (`#141715`): app body backgrounds — warm off-white, never pure white; its dark partner is a green-cast near-black, never pure black.
- **Card** (`#ffffff`) / **Card Night** (`#1c201e`): card and input surfaces in both themes.
- **Ink** (`#12241f`) / **Ink Inverse** (`#e8e6e1`): primary text — a green-cast ink rather than black, so text belongs to the same family as the brand.
- **Stone Line** (`#d6d3d1`) / **Stone Line Night** (`#57534e`): borders, ghost-button outlines, dividers — the primary means of separating flat surfaces.
- **Stone Muted** (`#78716c`) / **Stone Muted Night** (`#a8a29e`): micro-labels, secondary text, placeholders.
- **Mint** (`#ecf5f0`) / **Night Mint** (`#141b19`): the landing's alternating band background, one step off the paper.
- **Mint Line** (`#e4eae6`) / **Mint Line Night** (`#3a403d`): landing card and FAQ borders.
- **Sage Muted** (`#a9b5af`) / **Sage Inverse** (`#b7cfc6`): secondary and body text on petrol surfaces.
- **Alert Surface** (`oklch(97.1% 0.013 17.38)`) / **Alert Surface Night** (`oklch(25.8% 0.092 26.042)`): red-flag and `role="alert"` backgrounds (Tailwind red-50 / red-950, kept in the OKLCH the project's utilities declare).
- **Alert Ink** (`oklch(50.5% 0.213 27.518)`) / **Alert Ink Night** (`oklch(70.4% 0.191 22.216)`): alert text (Tailwind red-700 / red-400). Amber tones (Tailwind amber scale) mark warning badges only.

### Named Rules
**The Signal Green Rule.** Signal green may be *text* only on petrol-teal surfaces; on light surfaces it appears only as a fill carrying Signal Green Ink (`#04220f`). A green link on warm paper breaks the channel.

**The Paired-Neutrals Rule.** Every light token has a declared dark partner — no surface, border or text color exists in only one theme. Dark mode is a complete theme, not an inversion.

## Typography

**Display Font:** Plus Jakarta Sans (with `ui-sans-serif, system-ui, sans-serif` fallback) — the committed brand face, carried by the landing and brand moments.
**Body Font:** system sans, i.e. `ui-sans-serif, system-ui, sans-serif` — the working app (clinic + interview) renders in the system stack for density and zero webfont cost.
**Label Font:** the body stack, set as micro-caps (0.7rem / 600 / 0.14em uppercase).
**RTL Font:** Noto Nastaliq Urdu (with Noto Naskh Arabic fallback) for `[lang="ur"]` and `[lang="ps"]`.

**Character:** The pairing is deliberately two-register: extrabold geometric display on the marketing surface, plain system sans everywhere work happens. The landing is allowed to be loud; the app never is. Urdu and Pashto switch entirely to Nastaliq with an airy 2.15 line-height, because the script demands it.

### Hierarchy
- **Display** (800, 3rem base → 4.5rem at `sm`, line-height 1.02, tracking -0.025em): landing hero headline only ("Better information. Better consultations.").
- **Headline** (800, 2.25rem → 3rem at `sm`, line-height 1.08, tracking -0.025em): landing section headings.
- **Title** (600, 1.5rem → 1.875rem for prominent pages, tracking -0.025em): app page headings (`h1`), semibold not bold, always in Ink/stone-900.
- **Body** (400, 1rem, line-height 1.625): default reading size; app UI copy predominantly runs one step down at 0.875rem (`text-sm`) with 0.75rem (`text-xs`) for hints — the app's dense register.
- **Label** (600, 0.7rem, letter-spacing 0.14em, uppercase): `hf-label` micro-labels above fields and stats; Stone Muted.
- **Urdu/Pashto** (400, 1rem, line-height 2.15): replaces the whole stack under `[lang="ur"]` / `[lang="ps"]`.

### Named Rules
**The Two-Register Rule.** Extrabold display type (≥2.25rem, weight 800) belongs to the landing only. App headings stay semibold and ≤1.875rem; app body speaks in `text-sm`. Loud type in the working app is a bug, not a flourish.

## Layout

One spatial model across the surfaces: a centered container with 24px gutters (`px-6`), holding full-bleed background bands. The landing and patient pages use `max-w-6xl` (72rem); the clinic shell (header and `main`) uses `max-w-7xl` (80rem) so dashboards use a wide monitor. The landing bands alternate white and Mint (`#ecf5f0`), flipping to stone-800 and Night Mint in dark theme; the app keeps a single Warm Paper ground with white cards floating on it.

Density differs by intent. The app is compact — a 4-row-padded header (`py-4`), cards at 20–24px padding (`p-5`/`p-6`), tight `gap-4` grids — so a doctor scans a dashboard without scrolling. The landing is airy: 80–96px section padding (`py-20`/`sm:py-24`), a hero with 56–80px top padding, `gap-4` tile grids that expand `sm:grid-cols-2` → `lg:grid-cols-4`.

Reading widths: `max-w-3xl` for long-form prose, `max-w-2xl` for the interview column (`lg:max-w-3xl`; it stays a single focused column and thumb-reachable), `max-w-lg`/`max-w-md` for forms, dialogs and the checkout card, which are deliberately small and centered on desktop too.

**The Two-Column Rule.** Content that has a natural companion goes side by side from `lg` (1024px) and stacks in the same DOM order below it: clinic dashboard (appointments | sticky stats rail), clinic and patient report (report | sticky transcript), patient dashboard (welcome + appointments | doctor directory and booking). A rail is `17rem`–`24rem` wide, `lg:sticky lg:top-6`. Do not add a second column to a form or the interview.

Responsive behavior: the landing header shows its nav and sign-in buttons inline from `lg` and collapses them into one native `<details>` "Menu" below it (no client JS); the clinic header wraps — nav drops to a full-width third row on mobile (`order-3 w-full`) and returns inline at `sm`; hero type steps from 3rem to 4.5rem at `sm`; tile grids reflow 1 → 2 → 4 columns. RTL is native, not patched: `ms-auto`/logical spacing mirrors the header, and `[dir="rtl"]` flips text alignment.

Breakpoints are Tailwind's defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px (recorded in the sidecar).

## Elevation & Depth

This is a flat system with one signature lift. Depth is communicated first by 1px borders and tonal steps (paper → card → mint); shadows are reserved for cards, where a two-layer ink-tinted shadow gives a soft contact lift. Nothing floats at rest except cards. Focus rings are the only other shadow-like element, and they are interaction feedback, never decoration.

### Shadow Vocabulary
- **Card contact-lift, light** (`box-shadow: 0 1px 2px rgb(18 36 31 / 0.04), 0 18px 40px -28px rgb(18 36 31 / 0.28)`): every `hf-card` in light theme — a nearly invisible contact shadow plus a wide diffuse tinted with the ink color, so the shadow belongs to the palette.
- **Card contact-lift, dark** (`0 1px 2px rgb(0 0 0 / 0.3), 0 18px 40px -28px rgb(0 0 0 / 0.6)`): the dark partner — deeper, because cards must separate from Card Night.
- **Landing card shadow** (`0 18px 40px -32px rgb(7 49 11 / 0.4)`): white cards on Mint bands, tinted with Forest.
- **Hero disc** (`0 24px 60px -30px rgb(0 67 73 / 0.9)`): the single large shadow in the system, under the petrol demo disc — a stage light, used once.
- **Focus ring** (`0 0 0 3px rgb(15 118 110 / 0.12)`; dark: `0 0 0 3px rgb(45 212 191 / 0.16)`): 3px halo around focused inputs and buttons.
- **Step-card lift** (`shadow-sm`): small landing step cards only.

### Named Rules
**The Contact-Lift Rule.** Surfaces are flat at rest; the only ambient shadow is the card's two-layer lift. If a non-card element needs a shadow, it is a mistake — use a border or a tonal step instead.

## Shapes

The form language is soft and generous: fully rounded pills for anything actionable, then a descending radius family, defined once as theme tokens in `globals.css` — `--radius-card` 1.75rem (`hf-card`, `rounded-card`), `--radius-field` 1rem (inputs, `rounded-field`), `--radius-panel` 0.75rem (alert boxes and in-card panels, `rounded-panel`) — plus 1.5rem for landing tiles and the FAQ (`rounded-3xl`). Nothing in the system has a sharp corner; the minimum radius anywhere is 0.75rem.

Two signature geometries belong to the landing: the **lens arc** — bands whose top and bottom edges curve (`border-radius: 50% / 4rem`, with a curved-top-only footer variant) — and the **diagonal stripe** — a repeating -55° stripe at 8% opacity laid over petrol or signal-green fills as the only patterned decoration in the system. Borders are always 1px and always do the separating. The wordmark is a rounded tile carrying a single "H".

## Components

### Buttons
Confident pills with quick, quiet state changes.
- **Shape:** fully rounded (`9999px`), base padding 0.8rem 1.4rem, 0.95rem/500 text; size modifiers `hf-btn-sm` (0.5rem 1rem, `text-sm`, min height 2.5rem; the inline action button) and `hf-btn-block` (full width); landing variants `px-5`–`px-7`. Do not hand-roll `px-4 py-2 text-sm` on a button.
- **Primary:** Pine Teal background + white text; hover darkens to Pine Teal Hover. Dark theme flips to Bright Teal with `#06241f` ink, hovering to Bright Teal Hover.
- **Ghost:** white background, 1px Stone Line border, `#44403c` text; hover tints to `#fafaf9`. Dark partners: Card Night background, Stone Line Night border.
- **Accent (landing only):** Signal Green fill with Signal Green Ink text; sits on petrol or Forest surfaces only.
- **Focus:** every link, button, summary and `[tabindex]` gets a 2px Focus Teal outline with 2px offset on `:focus-visible` (Bright Teal in dark); mouse clicks do not trigger it.
- **States:** 150ms ease transitions on background, color, border and transform; `:active` presses down 1px (`translateY(1px)`); disabled drops to 0.5 opacity with `not-allowed` cursor.

### Inputs / Fields
Calm and conventional.
- **Shape:** 1rem radius, 1px Stone Line border, white background, 0.85rem 1rem padding, 1rem text.
- **Focus:** border shifts to Focus Teal with a 3px 12%-alpha ring of the same hue — no glow, no layout shift.
- **Dark:** Card Night background, Stone Line Night border, Ink Inverse text, Stone Muted Night placeholder.
- **Error / disabled:** errors are announced via `role="alert"` red surfaces, not by recoloring the field itself.

### Cards / Containers
The workhorse surface.
- **Corner Style:** 1.75rem (`hf-card`), 1.5rem for landing tiles.
- **Background:** Card (white) in light, Card Night in dark; landing tiles also fill Mint, Forest or Petrol by role.
- **Shadow Strategy:** contact-lift (see Elevation).
- **Border:** 1px — `rgb(231 229 228 / 0.9)` light, `rgb(63 63 66 / 0.9)` dark; landing cards use Mint Line.
- **Internal Padding:** 20–32px (`p-5` → `p-8`), scaled by content density.

### Badges
Tone chips for status, not decoration.
- **Style:** one chip scale, the `Badge` component (`src/components/ui.tsx`): fully rounded, `text-xs`/500, size `md` (4px 10px, headers and list rows) or `sm` (2px 8px, dense rows). Never below 12px text: no `text-[11px]`. Tones: neutral (stone), teal, amber, green, red, slate.
- **State:** static; tones pair light tint + deep ink (teal-50/teal-800) with dark partners (teal-950/teal-300).

### Appointment Steps
- **Style:** `AppointmentSteps` (`src/components/AppointmentSteps.tsx`) — a four-segment bar (Booked, Interview, Payment, Meeting) at the top of each patient-dashboard appointment, 6px segments with `text-xs` labels. Done is solid teal, current is half-strength teal with a bolder label, to-do is a stone track, unavailable is a pale track with a struck-through label. Screen readers get the state in words, so colour is never the only signal.
- **Data:** the states come from `appointmentSteps` (`src/lib/appointment-steps.ts`), a pure function of the draft, payment and meeting status the dashboard already has. The meeting is never "done", and an interview that closed without a report (escalated or abandoned) shows payment and meeting as unavailable rather than pointing at checkout.
- **Meeting panel:** below the bar, a `rounded-panel` tint. Waiting is stone with a disabled Join; open is teal with an active Join. The panel only appears once the draft is ready.

### Micro Labels
- **Style:** `hf-label` — 0.7rem, 600, 0.14em letter-spacing, uppercase, Stone Muted (Stone Muted Night in dark). Sits above stats and fields. In Urdu and Pashto (`lang="ur"`/`"ps"`) uppercase and tracking are dropped and the size rises to 0.85rem, because they break joined script; Roman Urdu (`ur-Latn`) keeps the Latin style.

### Navigation
- **Style:** the clinic header is frosted — white at 70% with `backdrop-blur` over Warm Paper, 1px Stone Line bottom border (dark: stone-900/70 + stone-700 border).
- **Links:** `text-sm`, fully rounded hit targets (`rounded-full px-3 py-2`).
- **Active:** teal tint pill — teal-50 background with teal-900 text (dark: teal-950/teal-200).
- **Default / hover:** Stone Muted text → Stone ink with a stone-100 tint (dark partners inverted).
- **Mobile:** nav wraps to a full-width row below the brand block; actions stay right (`ms-auto`).

### FAQ Accordion (signature)
- **Style:** white card, Mint Line border, 1.5rem radius, `+` glyph in muted grey-green.
- **Open state:** the whole card flips to Petrol Teal — white question text, `−` glyph in Signal Green, body in Sage Inverse with a 15%-white divider. The most dramatic state change in the system, and it still uses only brand colors.

### Red-Flag Alert (signature)
- **Style:** the `Alert` component (`<p role="alert">`, the element the e2e suite selects) — a `rounded-panel` red surface (`Alert Surface` + `Alert Ink`) for every inline error; pass only spacing or width as `className`. Never hand-roll a red `<p>`.
- **Escalation:** the interview's escalation card keeps `hf-card` geometry with a red-200 border so danger inherits the system's shapes instead of introducing new ones.

### Wordmark
- **Style:** the one `Wordmark` component — a rounded tile carrying a single "H" beside "Healthflow". Sizes `sm` (`size-8`, 0.75rem), `md` (`size-9`, 1rem), `lg` (`size-10`); `iconOnly` renders the tile alone above a page heading. Tones: `dark` (teal-800 tile, Ink label; the app), `light` (white-15% tile on tinted bands) and `landing` (Signal Green tile with Signal Green Ink, white label with a green "flow", on petrol). Do not draw the tile inline.

## Do's and Don'ts

### Do:
- **Do** keep every actionable control fully rounded (`9999px`) and every surface between 0.75rem and 1.75rem radius.
- **Do** give every light token its declared dark partner when adding a color, border or text style — `.dark` rules ship in the same change.
- **Do** separate flat surfaces with 1px Stone Line / Mint Line borders; reserve the two-layer shadow for cards.
- **Do** run app UI copy in the `text-sm` register with `hf-label` micro-caps for labels; use extrabold display sizes only on the landing.
- **Do** use signal green as text only on petrol surfaces; on light surfaces use it only as a fill with Signal Green Ink.
- **Do** confine red to `<Alert>` surfaces and red-flag cards; keep the system's shapes (`rounded-panel` boxes, card borders) even in escalation states.
- **Do** reach for `Alert`, `Badge`, `Wordmark` and the `hf-btn-*` size classes before writing a new one-off style.
- **Do** mirror spacing with logical properties (`ms-`/`me-`, `ps-`/`pe-`) and let `[dir="rtl"]` flip alignment rather than hard-coding sides.

### Don't:
- **Don't** add gradients — flat fills and the 8% diagonal stripe are the whole surface vocabulary.
- **Don't** introduce clinical blue-white or pure black; stay on Warm Paper/Night Paper and the green-cast inks.
- **Don't** shadow anything that isn't a card (the hero disc excepted — one stage light, used once).
- **Don't** put alarmist full-bleed red anywhere, or use red as a general accent; amber marks warnings in badges only.
- **Don't** set app headings above 1.875rem or in weights above 600; display type lives on the landing.
- **Don't** use signal-green text on light backgrounds, or Pine Teal as a large background fill — teal is an action color, petrol is the stage.
