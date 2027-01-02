<p align="center"><img src="../public/img/logo-round.webp" alt="Shifa Flow" width="200"></p>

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

A screen passes only when both LCP and load are under 3 s. The main content (LCP) shows within 1.7 s on every screen, network and language measured. Times are LCP / load in seconds, median of 3 runs.

| Screen                              | Fast 4G               | Slow 4G                   | 1 Mbps                | Downloaded |
| ----------------------------------- | --------------------- | ------------------------- | --------------------- | ---------- |
| Home `/`, English                   | 0.49 / 0.82           | 1.62 / 2.86               | 1.29 / 2.98           | 315 KB     |
| Home `/`, Urdu                      | 0.51 / 0.84           | 1.62 / 2.90               | 1.30 / **3.20**       | 341 KB     |
| `/records` and `/profile`, English  | 0.44–0.47 / 0.84–0.85 | 1.46–1.49 / **3.05–3.08** | 0.89–0.90 / 2.23–2.25 | 211–214 KB |
| Other 19 English screens            | 0.44–0.48 / 0.74–0.80 | 1.45–1.48 / 2.57–2.76     | 0.79–0.92 / 2.03–2.24 | 197–213 KB |
| Urdu `/doctors` and `/appointments` | 0.46–0.47 / 0.80      | 1.46–1.48 / 2.77          | 0.79–0.89 / 2.34      | 229–230 KB |
| Urdu `/intake` and `/report/[id]`   | 0.45–0.47 / 0.85      | 1.47–1.48 / **3.07–3.08** | 0.87–0.89 / 2.41–2.46 | 237–239 KB |

**What still fails:**

- **The screens at 3.05 to 3.08 s need one more round of script files.** The test server speaks HTTP/1.1, over which a browser fetches six files at a time. The live site speaks HTTP/2, which has no such limit. The same build behind a local HTTP/2 server, median of 5 runs: `/profile` 2.53 s, `/records` 2.49 s, Urdu `/intake` 2.67 s.
- **The home page stays around 3 s.** Over HTTP/2 it takes 3.2 to 3.4 s on slow 4G and at 1 Mbps, in both languages, because its 14 small pictures then share the line with the scripts. That was measured with the demo doctors' photos, 340 to 366 KB in all. Most of those pictures are in the first screenful, so loading them later would only move the wait to where people look.

The home page and the Urdu screens step by step, all measured on 2026-12-30 and 31:

| Screen, slow 4G / 1 Mbps, load in s | Before                | Smaller pictures and fonts | Now                   |
| ----------------------------------- | --------------------- | -------------------------- | --------------------- |
| Home `/`, English                   | 5.38 / 5.82           | 2.80 / 2.56                | 2.86 / 2.98           |
| Home `/`, Urdu                      | 5.73 / 6.49           | 3.61 / 3.39                | 2.90 / 3.20           |
| Four other Urdu screens             | 3.92–3.94 / 2.91–2.97 | 3.35–3.39 / 2.38–2.49      | 2.77–3.08 / 2.34–2.46 |

**The 1 Mbps passes depend on the delay assumed**, 150 ms here. With a longer delay they are narrow, and the Urdu ones may not hold.

**An earlier unexplained reading:** in a full run of 2026-12-27 `/doctors` (English, fast 4G) had a median of 26 s. No run since has repeated it. The cause is not known.

Screens measured: `/`, `/doctors`, `/doctors/[id]`, `/signin`, `/register`, `/join`; patient `/intake`, `/appointments`, `/appointments/[id]`, `/report/[id]`, `/records`, `/profile`; doctor `/dashboard`, `/appointments`, `/appointments/[id]`, `/patients`, `/patients/[id]`, `/availability`, `/profile`; admin `/admin`, `/admin/doctors`, `/admin/patients`, `/admin/appointments`.

## Pictures and fonts

`e2e/speed.e2e.ts` guards all of this.

**A changed picture or font needs a new file name.** Browsers keep everything under `/img` and `/fonts` for a week (`next.config.ts`), so the old one would stay on people's phones. Pages are never kept.

**Pictures.** The 12 home pictures weigh about 105 KB on a phone, down from about 440 KB. The logo is two files: 5 KB for the sign in the header, and 14 KB for the whole logo, which is fetched on the pages that open with it, near the bottom of the others, and where a page can be printed (see "The logo's cost"). Most of the old weight was invisible noise in the see-through part. To prepare a new one: set alpha up to 12 to 0 and from 243 to 255, stretch what lies between, and save as WebP at quality 86 (method 6, alpha quality 90). The hero has a second, smaller file for phones, `hero-560.webp` (quality 72, alpha quality 70).

**The logo's cost.** All tables in this file are from before the logo. Measured with and without it on 2027-01-02, slow 4G and 1 Mbps, English and Urdu home page and `/signin`, median of 7 runs:

- Over HTTP/2, as on the live site, the main content shows 0.03 to 0.16 s later and the full load ends 0.1 to 0.2 s later. The home page was over 3 s before (see "What still fails") and stays there.
- Over HTTP/1.1, as on the test server, the main content shows within 0.1 s of before. The full load of the Urdu home page on slow 4G ends 1 s later (3.9 s), because a 13th picture needs one more round of six files.

**Fonts.** Both come from our own server, so no other site learns who opens a page.

- DM Sans, for Latin letters: `dm-sans-400.woff2` and `dm-sans-700.woff2`.
- Noto Naskh Arabic, for Urdu and Pashto, in two files, both for the weights 400 to 700 and cut from Google's variable font (94 KB) with `pyftsubset`:
  - `noto-naskh-urdu-pashto.woff2` (26 KB) has the letters, signs and digits of the two languages. `src/i18n/tests/font.test.ts` fails when a text of ours uses a letter it lacks.
  - `noto-naskh-arabic.woff2` (50 KB) has the languages near them too. A browser fetches it only when such a letter is on the page, for example in a Sindhi name.

  ```bash
  pyftsubset NotoNaskhArabic.ttf --flavor=woff2 --layout-features='*' --no-hinting \
    --unicodes=U+0020,<the unicode-range of the small file in globals.css>
  pyftsubset NotoNaskhArabic.ttf --flavor=woff2 --layout-features='*' --no-hinting \
    --unicodes=U+0020-007E,U+00A0,U+00AB,U+00BB,U+0600-06FF,U+0750-077F,U+200B-200F,U+2010-2027,U+2030-203A,U+25CC,U+FDF2,U+FDFA-FDFC,U+FD3E-FD3F
  ```

  Rare letter forms that a person pastes from an old PDF show in the phone's own font.

**Every `@font-face` names its signs (`unicode-range`).** Without that the browser first waits for DM Sans to arrive, finds no Urdu letters in it, and only then asks for the Urdu font. That wait cost about 0.4 s on slow 4G.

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
