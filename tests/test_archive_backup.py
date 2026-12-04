import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from tools.archive_backup import make_backup,verify_backup,preview_restore

def fixture():
    ident={"clubId":331042,"platform":"common-gen5"}
    rows={"dashboard.json":{**ident,"matches":[{"matchType":"leagueMatch","matchId":"1"}],"members":[{"name":"A"}]},
          "history.json":{**ident,"changes":[{"kind":"preserved-baseline"}]},
          "status.json":{"clubId":331042,"collectionPaused":True}}
    return {k:json.dumps(v).encode() for k,v in rows.items()}

class BackupTests(unittest.TestCase):
    def test_roundtrip_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"archive.zip"; files=fixture()
            make_backup(files,path,"test")
            restored,manifest=verify_backup(path)
            self.assertEqual(restored,files)
            self.assertEqual(manifest["revision"],"test")
            with self.assertRaises(FileExistsError): make_backup(files,path,"test")
    def test_checksum_corruption(self):
        with tempfile.TemporaryDirectory() as directory:
            a=Path(directory)/"a.zip"; b=Path(directory)/"b.zip"
            make_backup(fixture(),a,"test")
            with zipfile.ZipFile(a) as src,zipfile.ZipFile(b,"w") as dst:
                for name in src.namelist():
                    dst.writestr(name,src.read(name)+(b" " if name=="dashboard.json" else b""))
            with self.assertRaisesRegex(ValueError,"Checksum mismatch"):verify_backup(b)
    def test_unexpected_zip_path(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"archive.zip";make_backup(fixture(),path,"test")
            with zipfile.ZipFile(path,"a") as z:z.writestr("../other.json","{}")
            with self.assertRaises(ValueError):verify_backup(path)
    def test_restore_detects_newer_matches_members_and_history(self):
        b=fixture(); c=fixture()
        d=json.loads(c["dashboard.json"]);d["matches"].append({"matchType":"leagueMatch","matchId":"2"});d["members"].append({"name":"B"});c["dashboard.json"]=json.dumps(d).encode()
        h=json.loads(c["history.json"]);h["changes"].append({"kind":"new"});c["history.json"]=json.dumps(h).encode()
        r=preview_restore(b,c)
        self.assertEqual(r["currentMatchKeysMissingFromBackup"],[["leagueMatch","2"]])
        self.assertEqual(r["currentMemberNamesMissingFromBackup"],["b"])
        self.assertFalse(r["backupContainsCurrentHistoryPrefix"])
        self.assertTrue(r["eaStatusMustNotBeRestored"])
        self.assertFalse(r["automaticRestore"])
    def test_wrong_club_rejected(self):
        files=fixture();files["status.json"]=b'{"clubId":0}'
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(ValueError):make_backup(files,Path(directory)/"a.zip","test")
