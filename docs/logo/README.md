# The logo

<p align="center"><img src="../../public/img/logo-round.webp" alt="Shifa Flow" width="260"></p>

`shifa-flow-logo.jpg` is the logo as the owner gave it on 2 January 2027. Every other file is cut
from it: cropped, freed from the white paper and made smaller. Nothing was drawn again and no
colour was changed. In the small sign only the paper goes: the heartbeat line stays white, so it
looks the same on the dark theme.

| File                                      | What it shows                          | Where it is used                                        |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------------------- |
| `public/img/logo-round.webp`              | The whole logo                         | Sign-in, registration, footer, printed pages, documents |
| `public/img/logo-sign.webp`               | The cross and the ring alone           | The header, beside the name as text                     |
| `src/app/favicon.ico`, `src/app/icon.png` | The cross and the ring on a white disc | The browser tab                                         |
| `src/app/apple-icon.png`                  | The same on white                      | The home screen of a phone                              |
| `src/app/opengraph-image.png`             | The whole logo on white                | The picture of a link shared in a chat                  |

- Use the whole logo from about 110 pixels wide (96 on a short phone, so that the sign-in button
  stays in sight). Below that its words cannot be read, so use the cross and the ring.
- The name in the header is text, not a picture, so it stays readable on the dark theme and for
  screen readers. It is written "Shifa Flow", as in every other text.
- Browsers keep the files in `public/img` for a week. A changed picture there needs a new file name.
- The pages that show it are in `src/components/Logo.tsx` and its callers; `e2e/logo.e2e.ts` tests them.
