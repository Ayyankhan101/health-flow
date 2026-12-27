# Screen load times (NFR-01, NFR-15)

Target: each screen in under 3 s on 4G and on 1 Mbps.

## Result (2026-12-27)

A screen passes only when both LCP and load are under 3 s.

- **English:** every screen measured passes, except the home page on slow 4G and 1 Mbps.
- **Urdu:** the home page fails on slow 4G and 1 Mbps. The four other screens measured fail on slow 4G on load time (about 4 s), though their main content shows within 1.8 s. They pass at 1 Mbps with little to spare.

Times are LCP / load in seconds, median of 3 runs.

| Screen                                                      | Fast 4G               | Slow 4G                   | 1 Mbps                | Downloaded |
| ----------------------------------------------------------- | --------------------- | ------------------------- | --------------------- | ---------- |
| Home `/`, English                                           | 0.94 / 1.37           | **3.35 / 5.08**           | **5.10 / 5.85**       | 637 KB     |
| Home `/`, Urdu                                              | 0.88 / 1.70           | **3.42 / 5.70**           | **5.53 / 6.48**       | 730 KB     |
| Other 20 English screens                                    | 0.74–1.00 / 0.94–1.20 | 1.52–1.90 / 2.54–2.65     | 0.86–1.27 / 2.09–2.34 | 187–198 KB |
| Urdu `/doctors`, `/intake`, `/appointments`, `/report/[id]` | 0.84–1.17 / 1.03–1.36 | 1.58–1.80 / **3.91–4.12** | 0.97–1.32 / 2.11–2.94 | 284–287 KB |

**The 1 Mbps passes depend on the delay assumed.** The table uses 150 ms. With 560 ms, as for slow 4G, three screens were re-measured: English `/signin` loaded in 2.91 s and the doctor's `/appointments/[id]` in 2.89 s (one of three runs took 3.03 s), and Urdu `/doctors` failed at 4.61 s. Treat the English passes as narrow and the Urdu ones as not holding.

Some single runs went over 3 s on screens whose median passes, up to 3.8 s.

**An earlier unexplained reading:** in an earlier full run `/doctors` (English, fast 4G) had a median of 26 s, so at least two of its three loads were that slow. Ten loads of that screen alone then took 0.97 to 1.14 s, and this full run did not repeat it. The cause is not known.

**Added later the same day:** the doctor's `/dashboard` and `/patients` pass on all three networks (at most 1.54 s LCP and 2.63 s load, about 190 KB). They were measured with `/signin` only, not in the full run above. That run was made before the encryption of personal details and the new admin and doctor screens, and was not repeated.

Screens measured: `/`, `/doctors`, `/doctors/[id]`, `/signin`, `/register`, `/join`; patient `/intake`, `/appointments`, `/appointments/[id]`, `/report/[id]`, `/records`, `/profile`; doctor `/appointments`, `/appointments/[id]`, `/patients/[id]`, `/availability`, `/profile`; admin `/admin`, `/admin/doctors`, `/admin/patients`, `/admin/appointments`.

## Home page

Much of its weight is images: the hero (about 110 KB) and 11 service and specialty pictures (about 20 to 40 KB each), about 440 KB in all. A rough aim is to load about 100 KB of images up front. Adding `loading="lazy"` to the pictures below the hero made little difference on its own (load 5.85 to 5.65 s at 1 Mbps, in a one-off trial) and was not investigated further.

## How it was measured

`npm run build`, then `E2E_DATABASE_URL=… npm run measure:speed` (see `e2e/speed.measure.ts`).

- Each screen: empty cache, 390 × 844 window, processor slowed 4 times, median of 3 runs.
- Fast 4G: 9 Mbps down, 1.5 up, 170 ms. Slow 4G: 1.44 Mbps down, 0.68 up, 560 ms. 1 Mbps: 1 down, 0.5 up, 150 ms. The requirement names no figures, so these are assumptions, roughly the browser's own throttling presets.
- LCP is when the largest content appeared; load is the browser's load event.

## Not covered

- **Connection setup.** The server was local over plain HTTP, so DNS and TLS handshakes are missing, including to the two Google hosts Urdu screens use. Real times will be higher, and the narrow passes may not hold.
- **The hosted site.** The server and database ran on the same machine, so hosting distance, cold starts and database time are not included.
- **Real phones and mobile networks.**
- **Pashto**, the other right-to-left language, and the other Urdu screens. `/verify` in any language.
- **The video call screen**, and time to respond after a click.
- Each screen had very little data. A long records list will be heavier.
