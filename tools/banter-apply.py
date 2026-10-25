#!/usr/bin/env python3
"""Apply blind-critic verdicts (docs/banter/_critic_out_*.json) to the merged pool and write the shipping set.

Keeps tier A first, then B, applying the editors' Urdu fixes, until the ElevenLabs character budget is spent
(default 15500 = one monthly quota minus a safety margin). Overflow goes to docs/banter/backlog.json for the
next month's quota. Re-run banter-merge.py first so curated.json is the full pool; this script reads the pool
from docs/banter/pool.json (written on first run so repeated runs are idempotent)."""
import json, sys
from pathlib import Path
B = Path(__file__).resolve().parent.parent / 'docs/banter'
BUDGET = int(sys.argv[1]) if len(sys.argv) > 1 else 15500
TAG = {'r': len('[gruff, shouting]') + 1, 'b': len('[cheeky, shouting]') + 1}
if not (B / 'pool.json').exists(): (B / 'pool.json').write_text((B / 'curated.json').read_text())
pool = json.loads((B / 'pool.json').read_text())
verdict = {}
for f in sorted(B.glob('_critic_out_[0-9].json')):
    for v in json.loads(f.read_text()): verdict[v['id']] = v
cverd = {v['id']: v for v in json.loads((B / '_critic_out_calls.json').read_text())}
cost = lambda e: len(e['r']['ur']) + len(e['b']['ur']) + TAG['r'] + TAG['b']
byid = {e['id']: e for e in pool['exchanges']}
ranked = []
for tier in ('A', 'B'):
    for i, v in verdict.items():
        if v['tier'] != tier or i not in byid: continue
        e = json.loads(json.dumps(byid[i]))
        for side in ('r', 'b'):
            if v.get('fix') and v['fix'].get(side): e[side].update(v['fix'][side])
        e['tier'] = tier
        ranked.append(e)
calls = []
for tier in ('A', 'B'):
    for c in pool['calls']:
        v = cverd.get(c['id'])
        if v and v['tier'] == tier:
            c = dict(c)
            if v.get('fix'): c.update(v['fix'])
            calls.append(c)
spent = sum(len(c['ur']) + TAG['r'] for c in calls)
ship, back = [], []
for e in ranked:
    if spent + cost(e) <= BUDGET: ship.append(e); spent += cost(e)
    else: back.append(e)
(B / 'curated.json').write_text(json.dumps({'exchanges': ship, 'calls': calls}, ensure_ascii=False, indent=1))
(B / 'backlog.json').write_text(json.dumps(back, ensure_ascii=False, indent=1))
tc = lambda L, t: sum(1 for e in L if e.get('tier') == t)
print(f'ship {len(ship)} exchanges (A={tc(ship,"A")} B={tc(ship,"B")}) + {len(calls)} calls, ~{spent} chars; backlog {len(back)}; dropped {len(pool["exchanges"]) - len(ranked)}')
