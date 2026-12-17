# Miyru site: design system

Kept in `.impeccable/` so GitHub Pages does not serve it. Mirrors the iOS app's "Portrait & Relic" theme.

## Colour (Restrained: warm neutrals plus one meaning colour)
| Token | Value | Use |
|---|---|---|
| canvas | #121012 | page ground, the 2 px seam between portraits, the vs badge |
| surface | #1c191b | the safety panel, support cards, photo placeholders |
| surface-raised | #272326 | scrollbar thumb |
| hairline | #2e2a2d | rules between rows, nav and footer borders |
| ink | #f5f1ea | text, the white capsule button |
| ink-soft | #cfc8c0 | long-form text on document pages, bios |
| ink-muted | #a39c95 | secondary text (about 7:1 on canvas) |
| champagne | #d8b77a | only "chosen": the voted portrait's frame, "vs", selection tint, caret |

## Type
- Serif: `ui-serif` (New York, as in the app) on Apple devices; self-hosted Source Serif 4 (OFL, `fonts/`) elsewhere. Headlines, names, questions and bios. Weight 400, tracking -0.015em, line-height 1.04, italic for the question and the second clause of a headline. Max 6rem.
- Sans: the system UI face (SF Pro on Apple). Body 17px, line-height 1.6.
- Wordmark: the app icon at 28px beside "Miyru" in the serif.

## Components
- Primary action: white capsule, 54px tall, 16px semibold. Until the App Store listing exists it is an outlined label ("Coming soon to the App Store"), not a link; swap `span.btn.is-soon` for `a.btn` with the listing URL at launch.
- The battle: two portraits edge to edge split by a 2px seam; question in serif italic above the seam; vs badge on it; name and age at each foot. Lists are hairline rows. Photos 20px radius outside the hero.
- No eyebrows, no section numbers, no emoji; icons are inline SVG.

## Motion
One authored moment: tap a portrait and the other drains to grey (grayscale + brightness 0.62, 0.45s), the chosen one lifts 3% inside a champagne frame, then the next pair and question fade in. Photos settle on load (scale 1.05 to 1, brightness up). Ease cubic-bezier(0.16, 1, 0.3, 1). Reduced motion: no scale, no settle, quick fades.

## Raster provenance
- img/w-left.jpg, w-right.jpg, m-left.jpg, m-right.jpg, bio.jpg: AI-generated with Google Gemini (December 2026) from the prompts in the app repo's `claude_generated_md/AI_PORTRAIT_PROMPTS.md`, cropped above Gemini's corner mark. Fictional people; the page labels them illustrative. Originals kept outside the repo.
- img/gem-*.png: the app's `AuraGem` view rendered with ImageRenderer, resized.
- img/og.jpg: screenshot of this site's first viewport, 1200x630.
- icon.png: the app icon.
