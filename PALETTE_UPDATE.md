# Triassic Studio v1.3 – Palette Organisation Update

This is a source-only patch for the previously delivered v1.1-compatible Studio
application (the public `Triassic-Trio/monster-rpg-studio` repository). It does not
change the game, map layout format, artwork, dependencies, or Pages workflow.

## Install and test

1. Save/export any important designs in the current browser.
2. Download the Studio ZIP and the separately delivered private
   `willowbrook-v1.3.assetpack.json`.
3. In Git Bash, from the **Studio** repository (adjust the local path if necessary):

```bash
cd /d/Projects/Monsters/monster-rpg-studio
git status
git switch main
git pull --ff-only origin main
git switch -c feature/palette-organisation
unzip -o ~/Downloads/Triassic_Studio_v1.3_Palette_Update.zip -d .
npm test
npm run build
npm run dev
```

If there are uncommitted changes, save/commit them before switching branches.
The patch replaces index.html, src/model.ts, src/main.ts, src/style.css and
tests/model.test.mjs; it adds src/palette.ts, tests/palette.test.mjs and this
document. Compare before overwriting any independently modified files.

4. Open the Vite URL. Import the v1.3 JSON from Downloads. The asset palette should
   show 185 assets, 10 categories and 8 biomes including General.
5. Choose Architecture, Coastal and type "cottage" in the search. The fishing
   cottage should be the only match. Clear filters, select Services, and confirm
   the large arena thumbnail is visible. Select a brush and place it; filter
   again and check that the current brush is still explicitly labelled if hidden.
6. Export a test map as JSON and PNG and reopen the JSON. Import the previous
   v1.2 pack and open a v1.2 export, then import v1.3 and check that the existing
   map is retained. Confirm the v1.1 pack is still usable with its own layout.

## Push and redeploy the public designer

```bash
git add index.html src/main.ts src/model.ts src/style.css src/palette.ts tests/model.test.mjs tests/palette.test.mjs PALETTE_UPDATE.md
git commit -m "feat: organise Studio assets by category and biome"
git push -u origin feature/palette-organisation
```

Open a PR to main. After merging, the existing Pages workflow tests, builds and
publishes the update. Check Actions → Deploy map designer for success, then reload
the existing Pages URL (Ctrl+F5 if the browser has cached the previous version).

**Never add the private pack to the public Studio repo or deploy it with Pages.**

## Commit the private cumulative asset pack separately

```bash
cd /d/Projects/Monsters/willowbrook-rpg
git status
git switch main
git pull --ff-only origin main
git switch -c feature/palette-asset-metadata
cp ~/Downloads/willowbrook-v1.3.assetpack.json asset-packs/
git add asset-packs/willowbrook-v1.3.assetpack.json
git commit -m "feat: add palette metadata to cumulative Studio asset pack"
git push -u origin feature/palette-asset-metadata
```

Merge this private-repo PR, retain older packs for existing layouts, and share
the new pack only with the team. Import it locally through the deployed Studio.

## Metadata and backward compatibility

The optional top-level pack field `palette` maps exact existing asset keys to
category and biome names, for example:

```json
{
  "palette": {
    "coastal:coastal-fishing-cottage": {
      "category": "Architecture",
      "biome": "Coastal"
    }
  }
}
```

A future pack may include any nonempty category and biome labels (up to 64
characters, no control characters). The selectors discover these dynamically;
familiar categories appear first and new categories follow alphabetically.
All filters intersect; the biome selector is exact (General is a separate
biome, not automatically included with other biomes). Clear filters resets
all three controls without changing the selected brush, placed objects, or map.

Metadata is presentation-only: v1.3 contains the same 16 sheets, exact image
bytes, frame definitions, original 185 keys, and same pack compatibility ID as
v1.2. Both can open the same exported layouts. The strict pack ID check remains
for other art versions: import the matching earlier pack to reopen its layouts.
Existing legacy packs without metadata receive reasonable name-based categories
and biomes, and still work. Future artwork/geometry changes should use a new
compatibility identity; metadata-only reclassification need not change it.

The parser rejects malformed metadata and mappings to unknown asset keys.
No changes are needed to the pack generator; packs without palette metadata
continue to import and can have metadata added separately.

## Verification

- 15 public automated tests passed (9 existing plus 6 new).
- TypeScript check and Vite production build passed.
- Actual v1.1, v1.2 and v1.3 packs parsed and matched source asset IDs, all native
  frame data and placement semantics. For v1.2/v1.3 the original 16 sheets are
  identical, including PNG data and tile metadata.
- All 185 v1.2 assets retained; v1.2 exported layout round-tripped against v1.3.
- Exact combined filter and category/biome discovery checked against the actual
  v1.3 pack. Private artwork was not included in test fixtures or the archive.
- Browser UI and hosted deployment have not been exercised; the local Chromium
  executable is unavailable. The smoke-check above should be run before merging.
