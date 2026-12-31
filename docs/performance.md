# Screen load times (NFR-01, NFR-15)

Target: each screen in under 3 s on 4G and on 1 Mbps.

## Server or browser?

Pages are drawn on the **server**. The browser gets a finished page and only runs the parts that react to a person.

| Part                                                                                                      | Where it is drawn | Why                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All 23 pages                                                                                              | Server, each time | Text shows before any script runs, which matters most on a slow phone. Who may read a record is checked before anything is sent. A page takes 4 to 20 ms. |
| Microphone, reading aloud, questions, time picker, forms, menus, video call (files marked `"use client"`) | Browser           | They need the microphone, sound, camera or an answer to a tap.                                                                                            |

Drawing whole pages in the browser instead would be slower: the phone would load the scripts first (about 150 KB) and then ask for the data. No page is stored ready-made either, because each one depends on the person, the language or the open times.

What a server page lacks is an answer in the moment of the tap. Three rules cover that:

- Use `src/components/Link.tsx`, not `next/link`. It shows a thin bar at the top 0.15 s after a tap, until the new page is there. `npm run lint:boundaries` refuses a direct `next/link`.
- A button that loads the page again keeps its "busy" state until the page is there: `router.refresh()` inside `useTransition`. The older forms (`ApiForm`, `ConsultForm`, `ReportForm`) say that it is saved instead, and can be pressed again at once.
- Never wait for a save inside that transition. It would hold up every other page change (see `src/components/useChange.ts`).

## Result (2026-12-31)

A screen passes only when both LCP and load are under 3 s.

- **English:** all 23 screens measured pass on all three networks.
- **Urdu:** the main content shows within 1.7 s everywhere. The load time fails on slow 4G for all five screens measured (3.4 to 3.6 s), and at 1 Mbps for the home page (3.4 s). What arrives last is the Urdu font. Until then the text shows in the phone's own font.

Times are LCP / load in seconds, median of 3 runs. The home page was measured once more after its hero picture was made smaller, with 5 runs in place of the script's 3.

| Screen                                                      | Fast 4G               | Slow 4G                   | 1 Mbps                | Downloaded |
| ----------------------------------------------------------- | --------------------- | ------------------------- | --------------------- | ---------- |
| Home `/`, English                                           | 0.49 / 0.83           | 1.64 / 2.80               | 1.29 / 2.56           | 311 KB     |
| Home `/`, Urdu                                              | 0.49 / 1.00           | 1.64 / **3.61**           | 1.29 / **3.39**       | 361 KB     |
| Other 22 English screens                                    | 0.45–0.47 / 0.75–0.80 | 1.44–1.46 / 2.59–2.74     | 0.84–0.89 / 1.97–2.15 | 193–209 KB |
| Urdu `/doctors`, `/intake`, `/appointments`, `/report/[id]` | 0.46–0.47 / 0.91      | 1.46–1.47 / **3.35–3.39** | 0.84–0.86 / 2.38–2.49 | 249–259 KB |

The same screens on the same day, before the pictures and fonts were changed:

| Screen                   | Slow 4G                   | 1 Mbps                | Downloaded |
| ------------------------ | ------------------------- | --------------------- | ---------- |
| Home `/`, English        | **3.28 / 5.38**           | **5.16 / 5.82**       | 653 KB     |
| Home `/`, Urdu           | **3.29 / 5.73**           | **5.69 / 6.49**       | 746 KB     |
| Other 22 English screens | 1.46–1.56 / 2.64–2.76     | 0.82–0.92 / 2.05–2.26 | 202–219 KB |
| Four other Urdu screens  | 1.48–1.50 / **3.92–3.94** | 0.82–0.84 / 2.91–2.97 | 302–312 KB |

**The 1 Mbps passes depend on the delay assumed**, 150 ms here. With a longer delay they are narrow, and the Urdu ones may not hold.

**An earlier unexplained reading:** in a full run of 2026-12-27 `/doctors` (English, fast 4G) had a median of 26 s. No run since has repeated it. The cause is not known.

Screens measured: `/`, `/doctors`, `/doctors/[id]`, `/signin`, `/register`, `/join`; patient `/intake`, `/appointments`, `/appointments/[id]`, `/report/[id]`, `/records`, `/profile`; doctor `/dashboard`, `/appointments`, `/appointments/[id]`, `/patients`, `/patients/[id]`, `/availability`, `/profile`; admin `/admin`, `/admin/doctors`, `/admin/patients`, `/admin/appointments`.

## Pictures and fonts

`e2e/speed.e2e.ts` guards all of this.

**A changed picture or font needs a new file name.** Browsers keep everything under `/img` and `/fonts` for a week (`next.config.ts`), so the old one would stay on people's phones. Pages are never kept.

**Pictures.** The 12 home pictures weigh about 105 KB on a phone, down from about 440 KB. Most of the old weight was invisible noise in the see-through part. To prepare a new one: set alpha up to 12 to 0 and from 243 to 255, stretch what lies between, and save as WebP at quality 86 (method 6, alpha quality 90). The hero has a second, smaller file for phones, `hero-560.webp` (quality 72, alpha quality 70).

**Fonts.** Both come from our own server, so no other site learns who opens a page.

- DM Sans, for Latin letters: `dm-sans-400.woff2` and `dm-sans-700.woff2`.
- Noto Naskh Arabic, for Urdu and Pashto: one file for the weights 400 to 700, cut from Google's variable font (94 KB to 50 KB) with `pyftsubset`:

  ```bash
  pyftsubset NotoNaskhArabic.ttf --flavor=woff2 --layout-features='*' --no-hinting \
    --unicodes=U+0020-007E,U+00A0,U+00AB,U+00BB,U+0600-06FF,U+0750-077F,U+200B-200F,U+2010-2027,U+2030-203A,U+25CC,U+FDF2,U+FDFA-FDFC,U+FD3E-FD3F
  ```

  It covers every letter of Urdu and Pashto. Rare letter forms that a person pastes from an old PDF show in the phone's own font.

Starting the Urdu font earlier (`preload`) was tried and made the home page slower, because it competes with the hero picture.

## How it was measured

`npm run build`, then `E2E_DATABASE_URL=… npm run measure:speed` (see `e2e/speed.measure.ts`).

- Each screen: empty cache, 390 × 844 window, processor slowed 4 times, median of 3 runs.
- Fast 4G: 9 Mbps down, 1.5 up, 170 ms. Slow 4G: 1.44 Mbps down, 0.68 up, 560 ms. 1 Mbps: 1 down, 0.5 up, 150 ms. The requirement names no figures, so these are assumptions, roughly the browser's own throttling presets.
- LCP is when the largest content appeared; load is the browser's load event.

## Not covered

- **Connection setup.** The server was local over plain HTTP, so DNS and TLS handshakes are missing. Real times will be higher, and the narrow passes may not hold.
- **The hosted site.** The server and database ran on the same machine, so hosting distance, cold starts and database time are not included.
- **Real phones and mobile networks.**
- **Pashto**, the other right-to-left language, and the other Urdu screens. `/verify` in any language, and the doctor's `/questions`.
- **The video call screen.**
- Each screen had very little data. A long records list will be heavier.
