import hashlib
import io
import sys
import tarfile
from pathlib import Path
from verify_package import REQUIRED, OPTIONAL, verify

def snapshot(root):
    root = Path(root).resolve(strict=True)
    files = {}
    for name in sorted(REQUIRED | OPTIONAL):
        file = root / name
        chain = [file, *file.parents]
        if any(part.is_symlink() for part in chain[:chain.index(root)]):
            raise ValueError(f"symlink outside release format: {name}")
        if not file.exists() and name in OPTIONAL:
            continue
        if not file.is_file():
            raise ValueError(f"expected regular checkout file: {name}")
        files[name] = file.read_bytes()
    verify(files)
    return files

def prepare(source, output):
    files = snapshot(source)
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        for name, data in files.items():
            member = tarfile.TarInfo("./"+name)
            member.size = len(data)
            member.mode = 0o644
            tar.addfile(member, io.BytesIO(data))
    archive = stream.getvalue()
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        reloaded = {}
        for member in tar:
            if not member.isfile():
                raise ValueError("release archive must contain only regular files")
            name = member.name.removeprefix("./")
            if name in reloaded:
                raise ValueError(f"duplicate release archive member: {name}")
            reloaded[name] = tar.extractfile(member).read()
    if files != reloaded:
        raise ValueError("packaged bytes do not match the verified snapshot")
    with Path(output).open("xb") as f:
        f.write(archive)
    return hashlib.sha256(archive).hexdigest()

if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: stage_release.py CHECKOUT ARTIFACT_TAR")
    print(prepare(*sys.argv[1:]))
