from html.parser import HTMLParser
from pathlib import PurePosixPath
from urllib.parse import urlsplit, urljoin
import sys, json, io, zipfile, tarfile, subprocess

GAME = "https://chameleonjp.com/junglegym_onigokko/"
RANKING = "https://chameleonjp.com/chameleonjp_lab/ranking.html?game=junglegym_onigokko"
REQUIRED = {"index.html", "ranking-manifest.json", "assets/css/game.css", "assets/js/game.js",
            "assets/js/language.js", "assets/js/ranking.js", "assets/js/start-receipt-outbox.js",
            "assets/vendor/three-r128.min.js",
            "assets/vendor/three-r128-LICENSE.txt", "assets/junglegym-social-v1.jpg"}
OPTIONAL = {".nojekyll", "docs/adversarial-review.md"}

class Markup(HTMLParser):
    def __init__(self):
        super().__init__(); self.styles=[]; self.scripts=[]; self.meta={}; self.links={}; self.canonical=None
    def handle_starttag(self, tag, attributes):
        a=dict(attributes)
        if len(a)!=len(attributes): raise ValueError("duplicate HTML attributes")
        if tag=="base": raise ValueError("unexpected base element")
        rel=(a.get("rel") or "").lower().split()
        if tag=="link" and "canonical" in rel:
            if self.canonical is not None: raise ValueError("duplicate canonical")
            self.canonical=a.get("href") or ""
        if tag=="link" and "stylesheet" in rel: self.styles.append(a.get("href"))
        if tag=="script" and "src" in a: self.scripts.append(a["src"])
        if tag=="meta" and a.get("property"):
            key=a["property"].lower()
            if key in self.meta: raise ValueError("duplicate metadata "+key)
            self.meta[key]=a.get("content")
        if a.get("id")=="ranking-link":
            if "ranking-link" in self.links: raise ValueError("duplicate ranking link")
            self.links["ranking-link"]=a.get("href") if tag=="a" else None

def verify(files):
    missing=REQUIRED-files.keys()
    if missing: raise ValueError("missing required files: "+", ".join(sorted(missing)))
    if files.keys()-REQUIRED-OPTIONAL: raise ValueError("unexpected public file")
    markup=Markup();markup.feed(files["index.html"].decode("utf-8"))
    if markup.canonical!=GAME or markup.meta.get("og:url")!=GAME:
        raise ValueError("canonical/OGP URL changed")
    if markup.links.get("ranking-link")!=RANKING:
        raise ValueError("ranking link changed")
    def path_for(url):
        if not url: raise ValueError("empty resource")
        resolved=urljoin(GAME,url)
        base=urlsplit(GAME);actual=urlsplit(resolved)
        if (actual.scheme,actual.netloc)!=(base.scheme,base.netloc) or not actual.path.startswith(base.path):
            raise ValueError("site resource escaped the release")
        p=actual.path.removeprefix(base.path)
        if p not in files: raise ValueError("broken resource "+p)
        return p
    refs=[path_for(url) for url in markup.styles+markup.scripts+[markup.meta.get("og:image")]]
    if len(refs)!=len(set(refs)): raise ValueError("duplicate entry-point resource")
    if set(refs)!={"assets/css/game.css", "assets/vendor/three-r128.min.js", "assets/js/language.js",
                  "assets/js/start-receipt-outbox.js", "assets/js/ranking.js", "assets/js/game.js",
                  "assets/junglegym-social-v1.jpg"}:
        raise ValueError("unexpected or absent entry-point resource")
    scripts=[path_for(url) for url in markup.scripts]
    if scripts.index("assets/js/start-receipt-outbox.js") >= scripts.index("assets/js/ranking.js"):
        raise ValueError("start receipt helper must load before ranking")
    for name in (p for p in refs if p.endswith(".js")):
        p=subprocess.run(["node","--check"],input=files[name],capture_output=True)
        if p.returncode: raise ValueError("invalid JavaScript: "+name)
    manifest=json.loads(files["ranking-manifest.json"])
    if manifest.get("canonical_url")!="https://chameleonjp-lab.github.io/junglegym_onigokko/" or manifest.get("game_id")!="junglegym_onigokko":
        raise ValueError("manifest identity changed")
    entries=manifest["ranking_entries"]
    expected={"normal":["timeout"],"hard":["timeout"],"oni_hard":["timeout","caught_max","fall_max"]}
    if len(entries)!=len(expected) or {v.get("mode_id"):v.get("ranked_results") for v in entries}!=expected:
        raise ValueError("ranking modes or result categories changed")
    if any(v.get("game_slug")!="junglegym_onigokko" for v in entries):
        raise ValueError("ranking slug changed")

def read_zip(path):
    files={}
    with zipfile.ZipFile(path) as z, tarfile.open(fileobj=io.BytesIO(z.read("artifact.tar"))) as t:
        for m in t.getmembers():
            n=m.name.removeprefix("./")
            if m.isdir(): continue
            if not m.isfile() or n.startswith("/") or ".." in PurePosixPath(n).parts or n in files:
                raise ValueError("non-regular, escaping or duplicate member")
            files[n]=t.extractfile(m).read()
    return files

if __name__=="__main__":
    verify(read_zip(sys.argv[1]))
    print("Verified allowed contents, references and ranking identity; no network or game starts")
