# VerityX logo

**Idea — "Soft check":** a tick (delivery verified) holds a diamond (the buyer's payment) in its crook.
The money rests in the check until the courier scans the QR; then it is released. Rounded corners keep it
human rather than bank-like.

![VerityX](png/verityx-horizontal-1200.png)

## Files

| Use | File |
|---|---|
| Primary (light backgrounds) | `verityx-horizontal.svg` · `verityx-stacked.svg` |
| Dark backgrounds | `verityx-horizontal-on-dark.svg` · `verityx-stacked-on-dark.svg` |
| One colour | `verityx-horizontal-black.svg` · `verityx-horizontal-white.svg` |
| Symbol only | `verityx-symbol.svg` (colour) · `-black` · `-white` · `-mono` (ink) |
| Small sizes (≤ 32 px) | `verityx-symbol-small.svg` · `verityx-symbol-small-black.svg` (wider gap, bigger payment) |
| App icon / avatar | `verityx-app-icon.svg` (rounded tile) · `verityx-app-icon-square.svg` (OS masks it) |
| Web icons | `web/favicon.ico` (16/32/48), `web/icon-*.png`, `web/apple-touch-icon.png`, `web/maskable-512.png` |
| PNG masters | `png/` (symbols 1024 px, lockups 1200 px wide, transparent) |
| Presentation | `presentation.html` (mockups: payment card, app icon, website, social, card, tab) |

In the app: `app/components/brand.tsx` (`LogoGlyph`, `LogoSymbol`, `LogoMark`, `Logo`), `app/app/icon.svg`,
`app/app/favicon.ico`, `app/app/apple-icon.png`.

## Colour

| Role | HEX | RGB | Theme token |
|---|---|---|---|
| Tick — Vault green | `#006C48` | 0 108 72 | `--brand` |
| Payment — Seal vermilion | `#D9471B` | 217 71 27 | `--seal` |
| Ink (text, dark tile) | `#09241A` | 9 36 26 | `--ink` |
| Paper (light bg, reversed tick) | `#F8F4EA` | 248 244 234 | `--paper` |
| Released lime (payment on dark) | `#C4F252` | 196 242 82 | `--lime` |

- On light: green tick + vermilion payment; wordmark ink with a green **X**.
- On dark (ink): paper tick + lime payment; wordmark paper with a lime **X**.
- When only one colour is possible, use the whole mark in ink, black or white. Never drop the diamond.

## Typography

Wordmark: **Hanken Grotesk Bold (700)**, tracking −3 %, outlined to paths in the SVGs (SIL OFL font — logo use allowed).
"Verity" in ink/paper, "X" in the accent colour. The app's UI font is the same family.

## Clear space & minimum size

- Clear space on every side = the height of the payment diamond.
- Symbol: minimum 16 px (use the `-small` cut below 32 px). Horizontal lockup: minimum 96 px wide.

## Don't

- Rotate, skew, outline or add shadows/gradients to the mark.
- Recolour the tick and diamond to the same accent, or swap their colours.
- Put the colour version on busy photos or mid-tone backgrounds — use white or ink one-colour instead.
- Re-type the wordmark in another font or change the letter spacing.

## Notes

- Geometry: 45° arms, tick thickness 46 u, payment gap 14 u, corner radius 10 u on a 256 grid; optical centre 2 u above
  the geometric centre. Generated with Python (shapely + fontTools); concave corners kept sharp on purpose.
- Trademark: no clearance search was done. Run a professional search before any commercial use.
