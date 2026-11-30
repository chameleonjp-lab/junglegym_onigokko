"""Materialize a previously validated game package locally; no uploads or deploys."""
import hashlib
import io
import json
import re
import sys
import tarfile
from pathlib import Path

from validate_checkout import git, verify_identity
from verify_package import REQUIRED, OPTIONAL, verify

def digest(data):
    return hashlib.sha256(data).hexdigest()

def read_snapshot(data):
    allowed=REQUIRED|OPTIONAL
    result={}
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as tar:
        for member in tar:
            key=member.name.removeprefix("./")
            if member.type!=tarfile.REGTYPE or member.name!="./"+key or key not in allowed:
                raise ValueError(f"invalid member: {member.name}")
            if key in result:
                raise ValueError(f"duplicate member: {member.name}")
            result[key]=tar.extractfile(member).read()
    verify(result)
    return result

def check_commit(root, commit, files):
    raw=git(root,"ls-tree","-rz",commit,"--",*sorted(REQUIRED|OPTIONAL))
    entries={}
    for item in filter(None,raw.split(b"\0")):
        meta,path=item.split(b"\t",1)
        mode,kind,oid=meta.split()
        if kind!=b"blob" or mode not in {b"100644",b"100755"}:
            raise ValueError("unexpected checkout type")
        entries[path.decode()]=oid.decode()
    if entries.keys()!=files.keys():
        raise ValueError("artifact file set differs from committed source")
    for key,oid in entries.items():
        if files[key]!=git(root,"cat-file","blob",oid):
            raise ValueError(f"artifact differs from committed bytes: {key}")

def materialize(path, expected, dest, root, commit):
    if not re.fullmatch(r"[0-9a-f]{64}",expected):
        raise ValueError("expected SHA-256 is malformed")
    verify_identity(root,commit)
    data=path.read_bytes()
    if digest(data)!=expected:
        raise ValueError("SHA-256 mismatch")
    files=read_snapshot(data)
    check_commit(root,commit,files)
    verify_identity(root,commit)
    dest.mkdir(mode=0o700)
    for key,data in sorted(files.items()):
        path=dest/key
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open("xb") as out:
            out.write(data)
    actual={}
    for path in dest.rglob("*"):
        if path.is_symlink() or not (path.is_dir() or path.is_file()):
            raise ValueError("unexpected materialized file type")
        if path.is_file():
            actual[path.relative_to(dest).as_posix()]=path.read_bytes()
    if actual!=files:
        raise ValueError("materialized bytes differ from validated input")
    return {"commit":commit,"tarSha256":expected,"files":{
        key:{"bytes":len(data),"sha256":digest(data)} for key,data in sorted(actual.items())
    }}

if __name__=="__main__":
    if len(sys.argv)!=6:
        raise SystemExit("usage: release_evidence.py TAR SHA256 EMPTY_DEST CHECKOUT COMMIT")
    _,path,sha,dest,root,commit=sys.argv
    print(json.dumps(materialize(Path(path),sha,Path(dest),Path(root),commit),sort_keys=True))
