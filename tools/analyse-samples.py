"""Use a real Pikafish search to cache the four tutorial lines for offline viewing."""
import json, re, subprocess
from pathlib import Path

project = Path(__file__).resolve().parents[1]
examples = json.loads(subprocess.check_output(["node", "-p",
    "JSON.stringify(require('./web/score.js').samples)"], cwd=project))
directory = project / "dist/universal/弈川.app/Contents/Resources/engine"
if not directory.exists():
    directory = project / "engine"
p = subprocess.Popen([str(directory / "pikafish")], cwd=directory, text=True,
                     stdin=subprocess.PIPE, stdout=subprocess.PIPE)
def send(cmd):
    print(cmd, file=p.stdin, flush=True)
def until(prefix):
    for line in p.stdout:
        if line.startswith(prefix):
            return
        yield line
    raise RuntimeError("Pikafish stopped")
data=[]
try:
    send("uci")
    list(until("uciok"))
    send("setoption name UCI_ShowWDL value true")
    send("setoption name Threads value 1")
    send("setoption name Hash value 64")
    for r in examples:
        send("ucinewgame")
        send("isready")
        list(until("readyok"))
        series=[]
        for i in range(len(r["moves"])+1):
            if r["result"]=="1-0" and i==len(r["moves"]):
                series.append([1000,0,0,0])
                continue
            send("position fen "+r["fen"]+(" moves "+" ".join(r["moves"][:i]) if i else ""))
            send("go depth 17")
            out=None
            for line in until("bestmove"):
                match=re.search(r"^info depth (\d+) .*? wdl (\d+) (\d+) (\d+) ",line)
                if match:
                    depth,w,d,l=map(int,match.groups())
                    out=[l,d,w,depth] if i%2 else [w,d,l,depth]
            assert out and sum(out[:3])==1000
            series.append(out)
        data.append(series)
        print(r["title"], len(series), series[:3])
finally:
    send("quit")
    p.wait(timeout=5)
print(json.dumps(data, separators=(',',':')))
