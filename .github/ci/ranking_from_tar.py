import json, subprocess, sys, tarfile
from pathlib import Path
with tarfile.open(sys.argv[1]) as t:
    files = {key:t.extractfile("./assets/js/"+name+".js").read().decode("utf-8")
             for key,name in [("client","ranking"),("game","game")]}
subprocess.run(["node",str(Path(__file__).with_name("ranking_mock.cjs"))],
               input=json.dumps(files,ensure_ascii=False).encode(),check=True)
