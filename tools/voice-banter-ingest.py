#!/usr/bin/env python3
"""Colab chunk zips + reports -> public/voice/bn/<id>.webm (mono Opus, loudness-normalised).

  python3 tools/voice-banter-ingest.py <dir with chunk_*.zip and report_*.json> [--all]

Only clips whose gate passed (Whisper similarity, duration, loudness; see colab_banter_tts.py) are installed, unless
--all. Failed ids are written to docs/banter/tts_failed.txt so the next Colab pass can retry just those."""
import json, subprocess, sys, zipfile, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1]); OUT = ROOT / 'public/voice/bn'; OUT.mkdir(parents=True, exist_ok=True)
ok_ids, failed, rows = set(), [], []
for rp in sorted(src.glob('report_*.json')):
    for r in json.loads(rp.read_text()):
        rows.append(r)
        (ok_ids.add(r['id']) if r['ok'] or '--all' in sys.argv else failed.append(r['id']))
tmp = Path(tempfile.mkdtemp())
for zp in sorted(src.glob('chunk_*.zip')):
    zipfile.ZipFile(zp).extractall(tmp)
n = 0
for w in sorted(tmp.glob('*.wav')):
    if w.stem not in ok_ids: continue
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(w), '-af',
                    'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse,'
                    'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,'
                    'acompressor=threshold=-18dB:ratio=3:attack=5:release=80,loudnorm=I=-15:TP=-1.5:LRA=9,apad=pad_dur=0.1',
                    '-ac', '1', '-c:a', 'libopus', '-b:a', '28k', str(OUT / f'{w.stem}.webm')], check=True)
    n += 1
(ROOT / 'docs/banter/tts_failed.txt').write_text('\n'.join(failed) + ('\n' if failed else ''))
sims = [r['sim'] for r in rows]
print(f'{n} clips installed, {len(failed)} failed the gate; mean whisper similarity {sum(sims)/max(1,len(sims)):.2f}')
