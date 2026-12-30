"""Create a PRIVATE local pack from the game checkout (Python standard library only).
Usage: python tools/create_asset_pack.py /path/to/monster-rpg /outside/public/repo/willowbrook.assetpack.json
"""
import base64, hashlib, json, sys
from pathlib import Path

def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    repo, output = Path(sys.argv[1]), Path(sys.argv[2])
    root = repo / "public/assets/maps"
    map_file = root / "willowbrook.json"
    data = json.loads(map_file.read_text(encoding="utf-8"))
    names = ["Terrain", "Water", "Vegetation", "Architecture", "Environment"]
    names += [t["name"] for t in data["tilesets"] if t["name"] not in names and t["name"] != "Village"]
    sheets = []
    for name in names:
        ts = next((t for t in data["tilesets"] if t.get("name") == name), None)
        if ts is None:
            raise ValueError(f"Missing embedded {name} tileset in {map_file}")
        path = root / ts["image"]
        png = path.read_bytes()
        # Keep only tileset definitions and images, never map data or game code.
        sheet = {k: ts[k] for k in ["name", "tilewidth", "tileheight", "columns", "tilecount", "imagewidth", "imageheight", "tiles"]}
        sheet["imageData"] = "data:image/png;base64," + base64.b64encode(png).decode("ascii")
        sheets.append(sheet)
    encoded = json.dumps(sheets, separators=(",", ":"), sort_keys=True).encode()
    pack = {"format": "triassic-asset-pack-v1", "id": "willowbrook-" + hashlib.sha256(encoded).hexdigest()[:12], "name": "Willowbrook", "sheets": sheets}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(pack, separators=(",", ":")), encoding="utf-8")
    print(f"Created private asset pack: {output} ({output.stat().st_size:,} bytes)")

if __name__ == "__main__":
    main()
