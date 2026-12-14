---
name: art-direction
description: >
  Use when generating or judging game art or image prompts: card art, scene art, portraits,
  hex tiles, "art direction", "art style", "STYLE.md", "prompt construction", "sphere color",
  "visual asset", or any visual asset decision.
last_validated_against: 2026-12-12
---

# Art direction

**The source of truth is the art style page, [threadbearer.co/style](https://threadbearer.co/style/) (`public/style/index.html`). Read it before you make or judge any picture.**

Christian, 2026-12-12: new art follows the game's **card and scene art**. That means moody, cinematic, semi-realistic digital illustration, storm-grey night, warm lamp or fire light against cold dark, and magic as vivid glowing light in the sphere's colour. `STYLE.md` used to describe thick oil paint with threads-only magic. That direction was retired, and `STYLE.md` now only points to the page. Don't follow older notes, code comments or archived pages that quote its rules (10–40% brightness, "magic 5–15% of the image", impasto, form-language tables) for new art.

How to make an image:
1. Pick two or three references of the same kind from the page's reference shelf.
2. Generate with the Nano Banana 3 skills (`image-asset-generate`), passing the references as `inputImagePaths`, using the prompt recipe on the page.
3. Don't put text in the picture. Use 16:9 for scenes and cards, 3:4 for portraits.

Art that ships but is off the look (front door, bright location art, old oil-paint scenes) is listed on the page. Don't use it as a reference.

Sphere colours: `--sphere-*` tokens in `src/index.css`. Map colours: the `dusk` theme in `src/components/HexMapV2/palette/paletteTheme.ts`.
