# Brand images

Masters (`*.jpg`) are the owner's originals. The site loads only the derived files.
`hero-berlin-night.jpg` is the wider v2 scene (1280x720, mirrored: the man stands
on the right) that replaced the first WhatsApp upload, so he fits every crop.

| name | widths | used on |
| --- | --- | --- |
| hero-berlin-night | 960, 1440, 1920, 2560 (16:9) | home hero (LCP, eager) |
| hero-berlin-day | 960, 1440, 1920 (16:9) | home hero, light theme (LCP) |
| globe-network | 800, 1400 | home globe, static fallback under the canvas |
| documents-desk | 640, 1024, 1600 | home, door "Behörde / Институция" |
| finance-dashboard | 640, 1024, 1600 | home, door "Steuern und Leistungen / Данъци и помощи" |
| mobile-app | 640, 1024, 1600 | home, app teaser |
| scanner-letter | 640, 1024, 1344 | home, flip card "HORIZON Scanner" (owner's image, 1344x756, no upscaling) |
| radar-dark / radar-light | 640, 1024, 1600 (square) | home, flip card "HORIZON Radar", dark and light theme (owner's laptop mockups, master 1984x1990) |
| tax-benefits-dark / tax-benefits-light | 640, 1024, 1600 (3:2) | home, flip card "Steuererklärung / Jobcenter / Arbeitsamt", dark and light theme (owner's images, master 2496x1664) |
| document-intelligence-dark / document-intelligence-light | 640, 1024, 1600 (3:2) | home, flip card "HORIZON Document Intelligence", dark and light theme (owner's laptop mockups, master 2496x1664) |
| scanner-daylight | 640, 1024, 1600 | home, flip card "HORIZON Scanner", light theme only (owner's daylight image, master 2576x1449) |

How the derived files are made:

1. Super-resolution x4 with Real-ESRGAN General x4v3 (ONNX, onnxruntime on CPU,
   128 px tiles with 16 px feathered overlap).
2. Lanczos down to each width, blended 85% super-resolved and 15% plain Lanczos
   from the master, so fine texture is kept and the model's smoothing does not look painted.
3. Encoded with Pillow: AVIF quality 70, WebP quality 85.

Re-run the same steps with the same names when a master changes.

`hero-berlin-day.jpg` is the owner's daylight photo (1280x720), mirrored like the night master (man on the right). Plain Lanczos upscale with light sharpening (no super-resolution); WebP quality 82, AVIF quality 60.
