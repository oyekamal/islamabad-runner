#!/usr/bin/env python3
"""Merge docs/banter/final_*.json (+ final_calls.json) into docs/banter/curated.json, dropping ids listed in
docs/banter/rejected.txt (one id per line, '#' comments allowed) and any exchange with a duplicate Roman punchline."""
import json, re
from pathlib import Path
B = Path(__file__).resolve().parent.parent / 'docs/banter'
rej = {l.split('#')[0].strip() for l in (B / 'rejected.txt').read_text().splitlines()} if (B / 'rejected.txt').exists() else set()
rej.discard('')
ex, seen = [], set()
for f in sorted(B.glob('final_[abc].json')) + sorted(B.glob('final_[d-z]*.json')):
    if f.name == 'final_calls.json': continue
    for e in json.loads(f.read_text()):
        key = re.sub(r'\W+', ' ', e['b']['ro'].lower()).strip()
        if e['id'] in rej or key in seen: continue
        seen.add(key); ex.append(e)
calls = [c for c in json.loads((B / 'final_calls.json').read_text()) if c['id'] not in rej]
(B / 'curated.json').write_text(json.dumps({'exchanges': ex, 'calls': calls}, ensure_ascii=False, indent=1))
print(len(ex), 'exchanges,', len(calls), 'calls')
