# Triassic Studio — Map Designer

A small browser-based visual map designer for the Triassic Trio monster RPG. It is intentionally **not** a game engine or a replacement for Tiled. It creates visual concepts and exact placement data that the game developer can integrate later.

## Run locally

Requires Node.js 22.13+ (the same minimum as the game repository).

```bash
npm ci
npm test
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). For a production build use `npm run build` and `npm run preview`.

Import the separately supplied **private** Willowbrook asset pack (`Willowbrook.assetpack.json`) using the Import asset pack button. It contains the exact art and definition data from the Willowbrook environment upgrade; it is not part of the public app or repository. The public app is empty until a local pack has been imported.

## Design a map

1. Choose the map name and dimensions (8–128 tiles in each direction), then New blank map. Creating a new map resets the current design; save or export important work first.
2. Pick grass, sand path or either water bank type and paint on the canvas. Drag to paint continuous strokes. Path edges and water shorelines recalculate automatically from connected neighbouring semantic tiles using the existing 47-mask definitions.
3. Select a building, tree, flower, tall grass or small prop. Click the tile where its bottom-left foot should sit. The translucent preview shows how the native sprite will be positioned. Overlapping objects are permitted for visual layout; objects must remain within the map bounds.
4. Erase removes the topmost object whose visible artwork bounding rectangle contains that tile, or resets terrain to base grass if there is no object. Undo/redo restores strokes and name changes (up to 30 undo steps). Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y; B selects paint, E selects erase.
5. Use zoom and the grid switch for layout accuracy. Single-click objects; drag terrain or erase strokes. Touch is supported through pointer events; scroll around the canvas to view large maps.
6. Save locally retains one map in this browser's local storage. The imported pack is also retained when storage permits. Restore local restores the most recent compatible save. Local storage is not a backup: use JSON export for portable copies, especially before changing browser or clearing storage.
7. Export PNG and Export JSON. Send **both** to Adrian privately. PNG is native 16×16 pixels per cell, without grid, cursor or zoom. JSON includes the exact semantic asset identifiers, positions and dimensions. It does not contain art. Reopen a JSON layout by importing the same asset pack then clicking Open layout.

Animation sequences use their first frame only in the designer. Collision, encounters, doorways, NPCs, gameplay, game map generation and GitHub submission are deliberately out of scope. This is a design draft rather than a playable map.

## Deploy publicly, keep assets private

Create a new **public** repository named `monster-rpg-studio` under Triassic-Trio. On a free GitHub organisation plan Pages hosting is available for public repositories. Do not make the existing game repository public. Do not add a README when creating the empty Studio repository; this archive already contains one.

Extract only the source ZIP into a new directory outside the game repository, then in Git Bash from that directory:

```bash
git init -b main
git add .
git commit -m "Initial Triassic Studio map designer"
git remote add origin https://github.com/Triassic-Trio/monster-rpg-studio.git
git push -u origin main
```

On the new repository go to **Settings → Pages → Build and deployment → Source → GitHub Actions**. The included `.github/workflows/pages.yml` tests, builds and deploys the static app on a push to main. If the initial workflow ran before Pages was configured, open the Actions tab and manually rerun or run the workflow. Once deployment succeeds, the expected address is:

https://triassic-trio.github.io/monster-rpg-studio/

The workflow uses a relative Vite base, so the editor works under a project Pages URL as well as on localhost. See GitHub's official [Pages setup guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

**Keep the private asset pack and exported map images/layouts outside this repository.** Share the pack only with the team. The public site never fetches private art, no API keys or tokens are needed, and the application does not upload authored maps. The browser retains data locally on the current origin; collaborators must download the pack and import it individually. The repo contains no Willowbrook or other game assets. The editor has no runtime dependencies.

## Refresh the asset pack later

From the Studio source directory with Python 3 installed:

```bash
python tools/create_asset_pack.py ../willowbrook-rpg ~/Downloads/Willowbrook.assetpack.json
```

The generator reads the embedded Terrain, Water, Vegetation, Architecture and Environment definitions and their actual PNGs relative to the game map; it fails on missing source instead of substituting guessed IDs. It writes only those definitions/atlases and gives the pack a content fingerprint. Save and share older packs to reopen existing layouts; an incompatible pack ID is rejected rather than silently changing art. No map content, player artwork, repository credentials or game source is included.

## Layout format for future conversion

```json
{
  "format": "triassic-layout-v1",
  "packId": "willowbrook-<fingerprint>",
  "name": "Example",
  "width": 8,
  "height": 8,
  "tileSize": 16,
  "anchor": "bottom-left-cell",
  "ground": ["terrain:grass-0", "terrain:path", "..."],
  "objects": [
    {"asset": "architecture:red-cottage", "x": 2, "y": 5},
    {"asset": "vegetation:large-tree-sun", "x": 0, "y": 7}
  ]
}
```

Example is abbreviated; actual ground contains width × height cells in row-major order. Coordinates are zero-based tile indices. An object's pixel position in the existing Tiled convention is `(x * 16, (y + 1) * 16)`, using the original bottom-left-aligned native art. Asset keys are lower-case tileset name and the original tile's semantic asset or kind, with unique ground brush keys. Grass variants include their actual local tile ID. Path/shoreline frames resolve using the same neighbour masks as the game; water of either material counts as connected water. Source frame IDs and properties are in the private pack, not assumed GIDs. This layout is not itself an engine-ready Tiled file.

## Verification

- Eight public synthetic-metadata model tests passed: masks, connected paths, mixed-bank water, atlas crop, object placement/erase, layout round-trip, invalid packs, drag and undo/redo.
- TypeScript and Vite production build passed. Built HTML contains relative asset paths for Pages.
- The actual separately provided private pack was validated: 37 palette assets, 47 path masks and 94 shoreline configurations; five original PNG atlases decoded. A sample layout was rendered with the same Canvas 2D drawing function using a headless native Canvas implementation and verified as a 240×192 PNG. This verification library is not a project dependency.
- Fresh dependency downloads were blocked in the test environment; build/test used the same already-installed Vite 6.3.6 and TypeScript 5.8.3 as the game. No working graphical browser executable was available, so manually smoke-test importing, painting, local save/restore, file downloads and mobile touch in your browser before publishing. The Pages workflow has not been deployed.

The app is designed to stay small. Future changes should address real contributor needs rather than rebuild the game engine.
