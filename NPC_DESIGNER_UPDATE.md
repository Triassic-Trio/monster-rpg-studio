# Triassic Studio v1.4 – NPC Designer

Source-only upgrade for the v1.3 Vite/TypeScript Studio in
`Triassic-Trio/monster-rpg-studio`. Apply to that project, not the Phaser game.
No dependency, build configuration, existing map pack, map schema or deployment
workflow changes. The NPC artwork is a separate private local import, not bundled.

## Install and run

Save/export important maps and commit or stash outstanding work before installing.
Download the Studio ZIP and `triassic-npc-v1.0.assetpack.json` separately.
In Git Bash, adjusting your local path as necessary:

```bash
cd /d/Projects/Monsters/monster-rpg-studio
git status
git switch main
git pull --ff-only origin main
git switch -c feature/npc-designer
unzip -o ~/Downloads/Triassic_Studio_v1.4_NPC_Designer.zip -d .
npm ci
npm test
npm run build
npm run dev
```

The ZIP replaces index.html, src/main.ts and src/style.css and adds
src/npcModel.ts, src/npcDesigner.ts, tests/npc.test.mjs and this guide.
If you have independently changed the replaced files since v1.3, review the
diff before committing. Node 22.13+ is required by the existing test command.

## Use and verify

Open the URL displayed by Vite. On the NPC Designer tab, import the private
NPC asset pack from Downloads. The separate Map Designer still imports its
existing Willowbrook packs.

- Choose body, skin, hairstyle, hair colour, outfit, outfit colour, headwear
  and accessory. The preview and full sheet update as options change.
- Select a facing direction and toggle walking. Randomise appearance without
  changing the NPC's writing fields. Choose an occupation and apply its outfit
  preset, or choose a different outfit manually.
- Fill in name, occupation, personality, backstory, dialogue (separate dialogue
  entries with a blank line) and behaviour (stationary or wandering). These
  are content definitions, not implemented game behaviour.
- Save locally, create a second character, load the first and reload the page.
  The last saved design for the imported pack should reopen. Browser storage is
  per origin/device and can be cleared, so export JSON for durable backups.
- Export both PNG and JSON. Keep the two matching filenames together. Import
  the JSON again with the same pack loaded to edit the character.
- Switch back to the Map Designer and confirm any unsaved layout is still
  present, painting and undo work and filters, map PNG/JSON export and old
  packs work normally. Keyboard shortcuts apply only in the map view.
- Check the responsive layout on a narrow browser/mobile device.

The example archive contains ten original characters with matching PNG/JSON
pairs. It is private artwork; do not place it in the public Studio project.

## Public Studio PR and Pages deployment

```bash
git add index.html src/main.ts src/style.css src/npcModel.ts src/npcDesigner.ts tests/npc.test.mjs NPC_DESIGNER_UPDATE.md
git commit -m "feat: add modular NPC designer to Triassic Studio"
git push -u origin feature/npc-designer
```

Open a PR into main. Once merged, the existing GitHub Actions "Deploy map
designer" workflow installs dependencies, tests, builds and publishes dist.
Check Actions for success and refresh the existing Pages URL, normally
https://triassic-trio.github.io/monster-rpg-studio/ (Ctrl+F5 if cached).

## Private NPC pack PR

Keep the asset pack in the private game repository alongside the map packs.
It is imported directly in the browser by each collaborator. Never commit
it, the examples or their artwork generator to the public Studio repo.

```bash
cd /d/Projects/Monsters/willowbrook-rpg
git status
git switch main
git pull --ff-only origin main
git switch -c feature/npc-asset-pack
mkdir -p asset-packs
cp ~/Downloads/triassic-npc-v1.0.assetpack.json asset-packs/
git add asset-packs/triassic-npc-v1.0.assetpack.json
git commit -m "feat: add private modular NPC asset pack"
git push -u origin feature/npc-asset-pack
```

Merge this PR separately. Collaborators can download the pack from the
private repo and import it locally on the public Pages app. No GitHub API,
login, upload, backend or remote storage is used in Studio. Imported pack and
saved designs remain in browser storage; anyone using the same browser
profile could access them. The app does not upload them. Clear the site's
storage on a shared computer if needed.

## Sprite and NPC contracts

- Native transparent 48 x 128 PNG, twelve 16 x 32 frames.
- Rows: down, left, right, up. Columns: step, idle, step.
- Walking preview sequence: 1, 0, 1, 2 (zero-based columns), looped.
- Body layers, outfit, hair, headwear and accessory are composited from
  RLE-indexed raster sheets using skin/hair/outfit palettes.
- Pack format: triassic-npc-pack-v1. NPC JSON format: triassic-npc-v1.
  JSON contains the chosen appearance identifiers, pack ID, writing fields,
  behaviour and matching sprite filename/frame metadata. The imagery is not
  embedded in each design JSON.
- NPC pack ID identifies its exact art revision. Retain this pack for reopening
  designs. Future incompatible revisions should get a new ID.
- Exported PNGs are ready for a later Phaser integration using the established
  frame layout. Map placement, NPC collision, autonomous wandering, dialogue
  execution and events are deliberately out of scope.

## Verification

21/21 automated tests passed (15 prior map and palette tests, six NPC tests);
TypeScript typecheck and Vite production build passed. All map model, renderer
and palette source files remain unchanged. Private-pack checks composed 256
body/option configurations, examined all 12 frames, and verified exact
RGBA equality between the compositor and all ten exported PNG files.
Public test fixtures contain only synthetic pixels, not the private art.
A working Chromium executable was unavailable in the build environment,
so the interactive browser smoke tests above remain for local verification.
