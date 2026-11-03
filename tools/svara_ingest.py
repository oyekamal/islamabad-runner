#!/usr/bin/env python3
"""Svara wavs (/tmp/svara_t2/out/<id>.wav, 24 kHz) -> public/voice/bn/<id>.webm. Trim silence, even loudness, mono Opus."""
import subprocess, sys, re, tempfile
from pathlib import Path
SRC = Path(sys.argv[1]); OUT = Path(__file__).resolve().parent.parent / 'public/voice/bn'
AF = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,'
      'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,'
      'dynaudnorm=f=150:g=15:p=0.95')
TARGET = -16.0     # per-clip integrated loudness; loudnorm is unreliable on 3 s clips
n = 0
for w in sorted(SRC.glob('*.wav')):
    with tempfile.TemporaryDirectory() as t:
        mid = Path(t) / 'm.wav'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(w), '-af', AF, '-ac', '1', '-ar', '24000', str(mid)], check=True)
        o = subprocess.run(['ffmpeg', '-i', str(mid), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        g = TARGET - float(re.findall(r'I:\s+(-?[\d.]+) LUFS', o)[-1])
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(mid), '-af', f'volume={g}dB,alimiter=limit=0.89,apad=pad_dur=0.1', '-c:a', 'libopus', '-b:a', '32k', str(OUT / f'{w.stem}.webm')], check=True); n += 1
print(n, 'clips ->', OUT)
