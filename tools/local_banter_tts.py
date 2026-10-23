# Local twin of colab_banter_tts.py (same gates, same voice targets). Run with the venv that has chatterbox-tts:
#   ~/ir_tts_venv/bin/python tools/local_banter_tts.py [--cpu] [--limit N]
# Generates every line that has no passing clip yet (reports in shots/colab_out), writes shots/colab_out/chunk_L<n>.zip +
# report_L<n>.json after every 20 lines so voice-banter-ingest.py can pick up partial progress.
import os, sys, json, re, difflib, random, zipfile, logging, glob, warnings
os.environ['USE_TF'] = '0'; os.environ['TQDM_DISABLE'] = '1'
import numpy as np, torch, torchaudio as ta, librosa, whisper, soundfile as sf
logging.disable(logging.CRITICAL); warnings.filterwarnings('ignore')
from pathlib import Path
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'shots/colab_out'; WORK = ROOT / 'shots/local_tts'; WORK.mkdir(parents=True, exist_ok=True)
N_TRIES = 5
done = set()
for rp in OUT.glob('report_[0-9]*.json'):
    done |= {r['id'] for r in json.loads(rp.read_text()) if r['ok']}
for rp in OUT.glob('report_L*.json'):
    done |= {r['id'] for r in json.loads(rp.read_text()) if r['ok']}
lines = [l for l in json.loads((ROOT / 'docs/banter/tts_lines.json').read_text()) if l['id'] not in done]
pid = lambda i: i[:-2] + ('_b' if i.endswith('_r') else '_r')
lines.sort(key=lambda l: 0 if pid(l['id']) in done else 1)   # finish half-voiced exchanges first
lim = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else len(lines)
lines = lines[:lim]; print(len(lines), 'lines to make', flush=True)
torch.set_num_threads(10)
dev = 'cpu' if '--cpu' in sys.argv or not torch.cuda.is_available() else 'cuda'
for who, st in (('ranger', -4.0), ('rider', +2.5)):
    y, r0 = librosa.load(str(ROOT / f'shots/voice_ref/{who}.wav'), sr=24000)
    sf.write(str(WORK / f'{who}_v.wav'), librosa.effects.pitch_shift(y, sr=r0, n_steps=st), r0)
REF = {w: str(WORK / f'{w}_v.wav') for w in ('ranger', 'rider')}
TARGET_F0 = {'ranger': 140.0, 'rider': 255.0}; TEMPO = {'ranger': 0.96, 'rider': 1.12}
EXAG = {'ranger': [0.9, 0.8, 1.0, 0.7, 0.85], 'rider': [1.1, 0.95, 1.25, 0.8, 1.0]}
def f0med(a, sr):
    f0, _, _ = librosa.pyin(a, fmin=70, fmax=500, sr=sr); f0 = f0[~np.isnan(f0)]
    return float(np.median(f0)) if len(f0) else None
m = ChatterboxMultilingualTTS.from_pretrained(device=dev); wm = whisper.load_model('small', device='cpu')
norm = lambda s: re.sub(r'[^ऀ-ॿ ]', '', s).replace('।', '').strip()
rep, wavs, part = [], [], 0
def flush():
    global rep, wavs, part
    if not rep: return
    part += 1; tag = f'L{os.getpid()}_{part}'
    json.dump(rep, open(OUT / f'report_{tag}.json', 'w'), ensure_ascii=False)
    with zipfile.ZipFile(OUT / f'chunk_{tag}.zip', 'w') as z:
        for f in wavs: z.write(f, Path(f).name)
    rep, wavs = [], []
for i, L in enumerate(lines):
    best = None
    for k in range(N_TRIES):
        torch.manual_seed(1000 + k); random.seed(k)
        ex = EXAG[L['who']][k % 5]
        wav = m.generate(L['dv'], language_id='hi', audio_prompt_path=REF[L['who']], exaggeration=ex, cfg_weight=0.3, temperature=0.8)
        a = wav.squeeze().cpu().numpy().astype('float32'); sr = m.sr
        dur = len(a) / sr; rms = float(np.sqrt((a ** 2).mean())); exp = max(0.8, len(norm(L['dv'])) / 11.0)
        asr = wm.transcribe(a, language='hi', fp16=False)['text']
        sim = difflib.SequenceMatcher(None, norm(asr), norm(L['dv'])).ratio()
        ok = sim >= 0.66 and 0.45 * exp <= dur <= 1.6 * exp + 0.6 and rms >= 0.07
        cand = dict(id=L['id'], sim=round(sim, 2), dur=round(dur, 2), rms=round(rms, 3), ex=ex, tries=k + 1, ok=ok, asr=asr)
        if best is None or (ok, sim) > (best[1]['ok'], best[1]['sim']): best = (a, cand)
        if ok: break
    a, c = best
    f = f0med(a, sr)
    if f: a = librosa.effects.pitch_shift(a, sr=sr, n_steps=float(np.clip(12 * np.log2(TARGET_F0[L['who']] / f), -7, 5)))
    a = librosa.effects.time_stretch(a, rate=TEMPO[L['who']]); c['f0'] = round(f0med(a, sr) or 0)
    p = WORK / f"{L['id']}.wav"; ta.save(str(p), torch.from_numpy(a).unsqueeze(0), sr)
    rep.append(c); wavs.append(str(p)); print(i + 1, len(lines), c['id'], c['sim'], 'OK' if c['ok'] else 'FAIL', flush=True)
    if len(rep) >= 20: flush()
flush(); print('ALL DONE', flush=True)
