import json, subprocess, sys, tarfile
from html.parser import HTMLParser
from pathlib import Path

class Keys(HTMLParser):
    def __init__(self):
        super().__init__(); self.values=set()
    def handle_starttag(self, tag, attrs):
        v=dict(attrs).get("data-i18n")
        if v: self.values.add(v)

with tarfile.open(sys.argv[1]) as t:
    page=t.extractfile("./index.html").read().decode("utf-8")
    code=t.extractfile("./assets/js/language.js").read().decode("utf-8")

keys=Keys()
keys.feed(page)
data=json.dumps({"code":code,"keys":sorted(keys.values)},ensure_ascii=False).encode()
subprocess.run(["node", str(Path(__file__).with_name("locale_smoke.cjs"))], input=data, check=True)
