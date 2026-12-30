# Studio compatibility update — cumulative asset pack v1.1

This small source patch allows Triassic Studio to import seven-sheet cumulative packs while preserving existing v1.0 pack support. It adds a Geography palette group; sheets tagged with studioKind=ground in their tile properties become brush assets. Original layout format, base semantic keys, local storage and strict pack ID checks remain unchanged. Keep previous packs for existing older layouts.
No artwork is included; do not copy the private pack into this public repository.

In Git Bash from D:/Projects/Monsters/monster-rpg-studio:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/geography-pack-support
unzip -o ~/Downloads/Triassic_Studio_v1.1_Compatibility.zip -d .
npm test
npm run build
npm run dev
```

Import the old pack and confirm it still works. Then export or save important designs and import the new private pack. Confirm the new Geography group, route terrain, and grass. Export JSON and PNG, reopen JSON using the same pack. Old layouts remain readable with the matching v1.0 pack.

The ZIP replaces src/model.ts, src/main.ts, tests/model.test.mjs and tools/create_asset_pack.py; if modified independently, merge manually instead. Generator now reads additional embedded tilesets from the game checkout (excluding legacy Village). Run it from the Studio root when subsequent game packs are ready.

```bash
git add src/model.ts src/main.ts tests/model.test.mjs tools/create_asset_pack.py ROUTE_PACK_UPDATE.md
git commit -m "Support cumulative geography asset packs"
git push -u origin feature/geography-pack-support
```

After PR merge to main the existing Pages workflow redeploys automatically. Verify Pages succeeds before telling collaborators to download v1.1 from the private game's asset-packs folder. No credentials, private artwork, or game maps in this patch.

Nine automated tests and Vite production build passed; actual seven-sheet pack parsed, all 78 assets available with all 37 old keys retained. Live browser smoke testing remains for you.
