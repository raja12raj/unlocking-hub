"""
Main auto-updater runner for FRPMatrix.
Runs every 6 hours via GitHub Actions (or manually via `python scripts/updater.py`).
Updates:
  - data/models.json
  - data/tools.json
  - data/updates.json
  - data/meta.json
  - data/bundle.js  (zero-CORS offline bundle for direct file:// usage)
"""
from __future__ import annotations

import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from adapters.generic_html import fetch_and_parse

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"


def load_json(name: str) -> Any:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def save_json(name: str, payload: Any) -> None:
    (DATA_DIR / name).write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def write_bundle(tools: list, models: list, updates: list, meta: dict) -> None:
    bundle = {
        "meta": meta,
        "tools": tools,
        "models": models,
        "updates": updates,
    }
    js = "window.__FRP_DATA__ = " + json.dumps(bundle, ensure_ascii=False) + ";\n"
    (DATA_DIR / "bundle.js").write_text(js, encoding="utf-8")


def main() -> None:
    start = time.time()
    now = datetime.now(timezone.utc)
    now_iso = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    today = now.strftime("%Y-%m-%d")

    meta = load_json("meta.json")
    tools = load_json("tools.json")
    models = load_json("models.json")
    updates = load_json("updates.json")

    # Build fast code -> model index
    code_index: dict[str, dict[str, Any]] = {}
    for m in models:
        for c in m.get("codes", []):
            code_index[c.upper()] = m

    new_updates: list[dict[str, Any]] = []
    seen_update_keys = {(u["tool"], u["modelId"], u["date"]) for u in updates}

    for tool in tools:
        slug = tool["slug"]
        result = fetch_and_parse(tool)
        tool["lastChecked"] = now_iso

        if not result["ok"]:
            tool["status"] = "Error"
            tool["lastError"] = result["error"]
            print(f"[WARN] {slug}: {result['error']}")
            continue

        tool["status"] = "Working"
        tool.pop("lastError", None)
        found_new_for_tool = False

        for item in result["items"]:
            code = item["code"].upper()
            brand = item["brand"]

            if code in code_index:
                model_obj = code_index[code]
                existing = next(
                    (s for s in model_obj["support"] if s["tool"] == slug), None
                )
                if existing is None:
                    model_obj["support"].append(
                        {
                            "tool": slug,
                            "source": tool.get("sourceType", "changelog"),
                            "ops": item["ops"],
                            "bit": item["bit"],
                            "method": item["method"],
                            "updated": today,
                        }
                    )
                    found_new_for_tool = True
                    key = (slug, model_obj["id"], today)
                    if key not in seen_update_keys:
                        seen_update_keys.add(key)
                        new_updates.append(
                            {
                                "date": today,
                                "tool": slug,
                                "modelId": model_obj["id"],
                                "title": f"{model_obj['brand']} {model_obj['model']} ({code}) support added",
                                "tag": "NEW",
                                "note": f"Auto-detected {', '.join(item['ops'])} support.",
                            }
                        )
            else:
                # Create a clean new model record without brand duplication
                new_id = slugify(f"{brand}-{code}")
                model_obj = {
                    "id": new_id,
                    "brand": brand,
                    "model": code,
                    "codes": [code],
                    "cpu": "Auto-detected",
                    "chipsetFamily": "Other",
                    "android": "Android",
                    "trending": False,
                    "support": [
                        {
                            "tool": slug,
                            "source": tool.get("sourceType", "changelog"),
                            "ops": item["ops"],
                            "bit": item["bit"],
                            "method": item["method"],
                            "updated": today,
                        }
                    ],
                }
                models.append(model_obj)
                code_index[code] = model_obj
                found_new_for_tool = True
                key = (slug, new_id, today)
                if key not in seen_update_keys:
                    seen_update_keys.add(key)
                    new_updates.append(
                        {
                            "date": today,
                            "tool": slug,
                            "modelId": new_id,
                            "title": f"{brand} {code} added",
                            "tag": "NEW",
                            "note": f"First seen via {tool['name']} ({', '.join(item['ops'])}).",
                        }
                    )

        if found_new_for_tool:
            tool["lastNewData"] = now_iso

    updates = (new_updates + updates)[:200]
    meta["lastUpdated"] = now_iso
    meta["lastSyncDurationSec"] = round(time.time() - start, 1)

    save_json("tools.json", tools)
    save_json("models.json", models)
    save_json("updates.json", updates)
    save_json("meta.json", meta)
    write_bundle(tools, models, updates, meta)
    print(f"[OK] Sync complete: {len(tools)} tools, {len(models)} models, {len(new_updates)} new updates.")


if __name__ == "__main__":
    main()
