#!/usr/bin/env python3
"""Generate the ranger/rider banter audio with ElevenLabs (eleven_v3) from docs/banter/curated.json.

  set -a; . ~/Documents/free_work/synctoon/.env; set +a
  python3 tools/voice-banter.py --dry               # character budget only, no API calls
  python3 tools/voice-banter.py --limit 6           # first 6 missing clips (test the cast)
  python3 tools/voice-banter.py                     # every missing clip; resumable, skips files that exist
  python3 tools/voice-banter.py --only bxc_001_r,bc_01

Two characters, two voices: RANGER (gruff, warm, out of breath) and RIDER (young, cheeky). Files land in
public/voice/bn/<id>.webm. Stops cleanly when the monthly quota runs out; re-run after the reset and it
continues where it stopped. ElevenLabs paid plans carry commercial rights to the output.
"""
import json, os, subprocess, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'voice' / 'bn'
VOICES = {'ranger': os.environ.get('RANGER_VOICE', 'tbNmrxvBSFe1YOyXX3mh'),   # rahul: older, native Urdu diction (Kamal picked, 2026-10-25)
          'rider':  os.environ.get('RIDER_VOICE',  'aPfeouerZvEVukwmLSP0')}   # haseeb: young, excited Hindi/Urdu radio voice (Kamal picked, 2026-10-25)
# short v3 audio tags: every tag character is billed, so keep them tiny
TAG = {'ranger': '[gruff, shouting]', 'rider': '[cheeky, shouting]'}

def jobs():
    d = json.loads((ROOT / 'docs/banter/curated.json').read_text())
    for e in d['exchanges']:
        yield e['id'] + '_r', 'ranger', e['r']['ur']
        yield e['id'] + '_b', 'rider', e['b']['ur']
    for c in d['calls']:
        yield c['id'], 'ranger', c['ur']

def synth(key, text, voice_id, dest):
    body = json.dumps({'text': text, 'model_id': 'eleven_v3',
                       'voice_settings': {'stability': 0.0, 'similarity_boost': 0.6, 'style': 1.0, 'use_speaker_boost': True}}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_64',
                                 data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        dest.write_bytes(r.read())

def main():
    a = sys.argv
    only = set(a[a.index('--only') + 1].split(',')) if '--only' in a else None
    limit = int(a[a.index('--limit') + 1]) if '--limit' in a else 10**9
    todo = [(i, w, t) for i, w, t in jobs() if (not only or i in only) and (only or not (OUT / f'{i}.webm').exists())]
    chars = sum(len(t) + len(TAG[w]) + 1 for _, w, t in todo)
    print(f'{len(todo)} clips to make, ~{chars} billed characters')
    if '--dry' in a: return
    key = os.environ.get('ELEVENLABS_API_KEY') or sys.exit('ELEVENLABS_API_KEY not set (source synctoon/.env)')
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = Path('/tmp/voice_bn'); tmp.mkdir(exist_ok=True)
    made = 0
    for i, who, text in todo[:limit]:
        mp3 = tmp / f'{i}.mp3'
        try:
            synth(key, f'{TAG[who]} {text}', VOICES[who], mp3)
        except urllib.error.HTTPError as e:
            print(f'STOP at {i}: HTTP {e.code} {e.read()[:160]!r} (quota? re-run after the reset)'); break
        dest = OUT / f'{i}.webm'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(mp3), '-af',
                        'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse,'
                        'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,'
                        'loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.1',
                        '-ac', '1', '-c:a', 'libopus', '-b:a', '24k', str(dest)], check=True)
        made += 1
        print(f'  {i:12s} {who:6s} {dest.stat().st_size/1024:5.1f} KB')
    print(f'{made} clips written to {OUT}')

if __name__ == '__main__':
    main()
