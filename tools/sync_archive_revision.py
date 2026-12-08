"""Align dashboard and status publication revisions without changing EA observations."""
import hashlib
import json
from pathlib import Path

def synchronize(folder):
    folder = Path(folder)
    dp, sp = folder / "dashboard.json", folder / "status.json"
    d, s = (json.loads(p.read_text(encoding="utf-8")) for p in (dp, sp))
    if d.get("clubId") != 331042 or s.get("clubId") != 331042:
        raise ValueError("Unexpected club ID")
    if not isinstance(d.get("members"), list) or not isinstance(d.get("matches"), list):
        raise ValueError("Invalid archive")
    # Exclude collection-attempt metadata; include career and all published observations.
    payload = {k: v for k, v in d.items() if k != "sync"}
    revision = hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True,
                                        separators=(",", ":")).encode("utf-8")).hexdigest()[:16]
    sync = d.setdefault("sync", {})
    for p, obj, target in ((dp, d, sync), (sp, s, s)):
        if target.get("revision") == revision:
            continue
        target["revision"] = revision
        tmp = p.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        tmp.replace(p)
    print("Consistent archive revision:", revision)
    return revision

if __name__ == "__main__":
    synchronize(Path(__file__).resolve().parents[1] / "data")
