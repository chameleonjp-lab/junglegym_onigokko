import hashlib
import re
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from stage_release import prepare
from verify_package import REQUIRED, OPTIONAL

def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root)

def verify_identity(root, commit):
    if not re.fullmatch(r"[0-9a-f]{40}", commit) or git(root, "rev-parse", "HEAD").decode().strip() != commit:
        raise ValueError("checkout does not match the workflow commit")

def verify_tree(root, commit, tar_path):
    with tarfile.open(tar_path) as tar:
        actual = {}
        for m in tar:
            if not m.isfile():
                raise ValueError("artifact must contain only regular files")
            name = m.name.removeprefix("./")
            if name in actual:
                raise ValueError(f"duplicate artifact member: {name}")
            actual[name] = tar.extractfile(m).read()
    raw = git(root, "ls-tree", "-rz", commit, "--", *sorted(REQUIRED | OPTIONAL))
    entries = {}
    for item in raw.split(b"\0"):
        if not item:
            continue
        meta, path = item.split(b"\t", 1)
        mode, kind, oid = meta.split()
        if mode not in {b"100644", b"100755"} or kind != b"blob":
            raise ValueError("non-regular source in commit")
        entries[path.decode()] = oid
    if actual.keys() != entries.keys():
        raise ValueError("artifact file set differs from committed source")
    for p, oid in entries.items():
        if actual[p] != git(root, "cat-file", "blob", oid.decode()):
            raise ValueError(f"artifact differs from committed bytes: {p}")

def validate(source, commit, output):
    root = Path(source).resolve(strict=True)
    verify_identity(root,commit)
    with tempfile.TemporaryDirectory() as d:
        tar = Path(d)/"artifact.tar"
        expected = prepare(root,tar)
        verify_tree(root,commit,tar)
        subprocess.run([sys.executable, str(Path(__file__).with_name("locale_from_tar.py")),str(tar)],check=True)
        subprocess.run([sys.executable, str(Path(__file__).with_name("ranking_from_tar.py")),str(tar)],check=True)
        archive = tar.read_bytes()
        if hashlib.sha256(archive).hexdigest() != expected:
            raise ValueError("artifact changed during validation")
        verify_identity(root,commit)
        with Path(output).open("xb") as f:
            f.write(archive)
    return expected

if __name__=="__main__":
    if len(sys.argv)!=4:
        raise SystemExit("usage: validate_checkout.py CHECKOUT COMMIT ARTIFACT_TAR")
    print(validate(*sys.argv[1:]))
