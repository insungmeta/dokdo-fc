"""Offline, checksum-verified archive backups and non-destructive restore previews."""
import argparse
import hashlib
import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = ("dashboard.json", "history.json", "status.json")
OPTIONAL = ("ourproclub-observation.json",)
ALLOWED = set(REQUIRED + OPTIONAL)
LIMIT = 100 * 1024 * 1024

def sha(data):
    return hashlib.sha256(data).hexdigest()

def require(ok, message):
    if not ok:
        raise ValueError(message)

def validate(files):
    require(set(REQUIRED) <= set(files) <= ALLOWED, "Unexpected backup file set")
    parsed = {}
    for name, data in files.items():
        require(len(data) <= LIMIT, "Archive file too large")
        obj = json.loads(data)
        require(isinstance(obj, dict) and obj.get("clubId") == 331042, "Wrong archive club")
        if name != "status.json":
            require(obj.get("platform") == "common-gen5", "Wrong archive platform")
        parsed[name] = obj
    d,h = parsed["dashboard.json"],parsed["history.json"]
    require(isinstance(d.get("matches"),list) and isinstance(d.get("members"),list)
            and isinstance(h.get("changes"),list) and h["changes"], "Incomplete archive")
    return parsed

def read_current(data_dir):
    files = {name:(data_dir/name).read_bytes() for name in REQUIRED}
    for name in OPTIONAL:
        if (data_dir/name).is_file(): files[name]=(data_dir/name).read_bytes()
    validate(files)
    return files

def make_backup(files, output, revision):
    validate(files)
    manifest={"schemaVersion":1,"clubId":331042,"platform":"common-gen5",
              "revision":revision,"createdAt":datetime.now(timezone.utc).isoformat(),
              "files":{name:{"sha256":sha(data),"bytes":len(data)} for name,data in files.items()}}
    with zipfile.ZipFile(output,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,data in files.items(): z.writestr(name,data)
        z.writestr("manifest.json",json.dumps(manifest,indent=2))
    return manifest

def verify_backup(path):
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        names=[i.filename for i in infos]
        require(len(names)==len(set(names)), "Duplicate ZIP entry")
        require(set(REQUIRED)|{"manifest.json"} <= set(names) <= ALLOWED|{"manifest.json"}, "Unexpected ZIP entry")
        require(all(i.file_size <= (65536 if i.filename=="manifest.json" else LIMIT) for i in infos),"Oversized ZIP entry")
        manifest=json.loads(z.read("manifest.json"))
        require(manifest.get("schemaVersion")==1 and manifest.get("clubId")==331042 and manifest.get("platform")=="common-gen5","Invalid manifest")
        require(set(manifest["files"])==set(names)-{"manifest.json"},"Manifest file mismatch")
        files={}
        for name,info in manifest["files"].items():
            data=z.read(name)
            require(info["bytes"]==len(data) and info["sha256"]==sha(data),"Checksum mismatch: "+name)
            files[name]=data
    validate(files)
    return files,manifest

def preview_restore(backup,current):
    b,c=validate(backup),validate(current)
    old,new=b["dashboard.json"],c["dashboard.json"]
    def keys(rows): return {(m.get("matchType"),str(m.get("matchId"))) for m in rows}
    def members(rows): return {str(p.get("name","")).strip().casefold() for p in rows}
    bh,ch=b["history.json"]["changes"],c["history.json"]["changes"]
    return {"mode":"preview-only","automaticRestore":False,
            "currentMatchKeysMissingFromBackup":[list(k) for k in sorted(keys(new["matches"])-keys(old["matches"]),key=str)],
            "currentMemberNamesMissingFromBackup":sorted(members(new["members"])-members(old["members"])),
            "backupContainsCurrentHistoryPrefix":len(bh)>=len(ch) and bh[:len(ch)]==ch,
            "backupHistoryEntries":len(bh),"currentHistoryEntries":len(ch),
            "changedFiles":[name for name in sorted(set(backup)|set(current)) if backup.get(name)!=current.get(name)],
            "eaStatusMustNotBeRestored":True}

def outside_repo(path):
    path=path.resolve()
    require(path!=ROOT and ROOT not in path.parents,"Use output outside repository")
    return path

def main():
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="command",required=True)
    b=sub.add_parser("backup");b.add_argument("output",type=Path);b.add_argument("--revision",required=True)
    v=sub.add_parser("preview");v.add_argument("backup",type=Path);v.add_argument("output",type=Path)
    a=p.parse_args()
    current=read_current(ROOT/"data")
    if a.command=="backup":
        out=outside_repo(a.output)
        make_backup(current,out,a.revision)
        verified,_=verify_backup(out)
        require(verified==current,"Backup roundtrip failed")
        print(json.dumps({"verified":True,"bytes":out.stat().st_size,"files":sorted(verified)}))
    else:
        files,manifest=verify_backup(a.backup)
        report=preview_restore(files,current)
        out=outside_repo(a.output)
        out.mkdir(mode=0o700,exist_ok=False)
        # Do not stage EA status as an applicable replacement.
        for name,data in files.items():
            if name!="status.json": (out/name).write_bytes(data)
        (out/"restore-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        print(json.dumps(report,ensure_ascii=False))
    return 0

if __name__=="__main__":
    raise SystemExit(main())
