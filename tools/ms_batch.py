#!/usr/bin/env python3
"""curated.json -> public/voice/bn/*.webm via ms_voice.render_motion (clean voice, no added noise). Run with ~/ir_edge_venv/bin/python."""
import json, subprocess, sys, tempfile
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, str(Path(__file__).parent)); import ms_voice
ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT / 'public/voice/bn'

def job(a):
    cid, who, text = a; dst = OUT / f'{cid}.webm'
    if dst.exists(): return cid
    with tempfile.TemporaryDirectory() as t:
        w = Path(t) / 'a.wav'; ms_voice.render_motion(text, who, w, seed=abs(hash(cid)) % 997)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(w), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=4', '-ac', '1', '-c:a', 'libopus', '-b:a', '28k', str(dst)], check=True)
    return cid

if __name__ == '__main__':
    d = json.loads((ROOT / 'docs/banter/curated.json').read_text()); OUT.mkdir(parents=True, exist_ok=True)
    jobs = [(e['id'] + '_r', 'ranger', e['r']['ur']) for e in d['exchanges']] + [(e['id'] + '_b', 'rider', e['b']['ur']) for e in d['exchanges']] \
         + [(c['id'], 'ranger', c['ur']) for c in d['calls']]
    with ProcessPoolExecutor(4) as ex:
        for i, c in enumerate(ex.map(job, jobs), 1):
            if i % 25 == 0: print(i, '/', len(jobs), flush=True)
