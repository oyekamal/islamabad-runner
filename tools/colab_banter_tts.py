# Runs ON a Colab T4 (pasted into colab_execute). Chatterbox multilingual (MIT) clones the two reference voices and
# reads Devanagari-transliterated Urdu. Every clip is gated: Whisper round-trip similarity, duration sanity, loudness.
# Set CHUNK=(start,end) and N_TRIES before running. Inputs come from Drive: banter_ref/{ranger,rider}.wav, banter_ref/tts_lines.json
import os, subprocess, sys, json, re, difflib, random, zipfile
os.environ['USE_TF'] = '0'
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'chatterbox-tts', 'openai-whisper', 'librosa', 'soundfile'], check=True)
subprocess.run([sys.executable, '-m', 'pip', 'uninstall', '-y', '-q', 'torchvision'])
import numpy as np, torch, torchaudio as ta, librosa, whisper
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
if 'LINES_OVERRIDE' in globals(): START, LINES = 0, LINES_OVERRIDE
else:
    START, END = CHUNK
    LINES = json.load(open('/content/tts_lines.json'))[START:END]
# TWO different people: an older, deeper, slower ranger and a younger, brighter, quicker rider. The reference clips are
# pitch-shifted first so the clone starts from a different voice, then every output is shifted to a MEASURED target pitch.
import soundfile as sf
for who, st in (('ranger', -4.0), ('rider', +2.5)):
    y, r0 = librosa.load(f'/content/ref/{who}.wav', sr=24000)
    sf.write(f'/content/ref/{who}_v.wav', librosa.effects.pitch_shift(y, sr=r0, n_steps=st), r0)
REF = {'ranger': '/content/ref/ranger_v.wav', 'rider': '/content/ref/rider_v.wav'}
TARGET_F0 = {'ranger': 140.0, 'rider': 255.0}     # Hz median; ~110 Hz apart = clearly an older man vs a teenager
TEMPO = {'ranger': 0.96, 'rider': 1.12}           # older = a touch slower, younger = quicker (also fixes the slow rider)
EXAG = {'ranger': [0.9, 0.8, 1.0, 0.7], 'rider': [1.1, 0.95, 1.25, 0.8]}   # the rider shouts over a bike engine: more expressive
def f0med(a, sr):
    f0, _, _ = librosa.pyin(a, fmin=70, fmax=500, sr=sr); f0 = f0[~np.isnan(f0)]
    return float(np.median(f0)) if len(f0) else None
m = ChatterboxMultilingualTTS.from_pretrained(device='cuda'); wm = whisper.load_model('small')
os.makedirs('/content/out', exist_ok=True)
norm = lambda s: re.sub(r'[^ऀ-ॿ ]', '', s).replace('।', '').strip()
rep = []
for L in LINES:
    best = None
    for k in range(N_TRIES):
        torch.manual_seed(1000 + k); random.seed(k)
        ex = EXAG[L['who']][k % 4]
        wav = m.generate(L['dv'], language_id='hi', audio_prompt_path=REF[L['who']], exaggeration=ex, cfg_weight=0.3, temperature=0.8)
        a = wav.squeeze().cpu().numpy().astype('float32'); sr = m.sr
        dur = len(a) / sr; rms = float(np.sqrt((a ** 2).mean()))
        exp = max(0.8, len(norm(L['dv'])) / 11.0)
        asr = wm.transcribe(a, language='hi', fp16=True)['text']
        sim = difflib.SequenceMatcher(None, norm(asr), norm(L['dv'])).ratio()
        ok = sim >= 0.72 and 0.45 * exp <= dur <= 2.0 * exp + 0.8 and rms >= 0.07
        cand = dict(id=L['id'], sim=round(sim, 2), dur=round(dur, 2), rms=round(rms, 3), ex=ex, tries=k + 1, ok=ok, asr=asr)
        if best is None or (ok, sim) > (best[1]['ok'], best[1]['sim']): best = (a, cand)
        if ok: break
    a, c = best
    f = f0med(a, sr)
    if f:
        n = float(np.clip(12 * np.log2(TARGET_F0[L['who']] / f), -7, 5))
        a = librosa.effects.pitch_shift(a, sr=sr, n_steps=n)
    a = librosa.effects.time_stretch(a, rate=TEMPO[L['who']])
    c['f0'] = round(f0med(a, sr) or 0)
    ta.save(f"/content/out/{L['id']}.wav", torch.from_numpy(a).unsqueeze(0), sr)
    rep.append(c); print(c['id'], L['who'], 'sim', c['sim'], 'dur', c['dur'], 'rms', c['rms'], 'f0', c.get('f0'), 'OK' if c['ok'] else 'FAIL', c['tries'])
json.dump(rep, open(f'/content/report_{START}.json', 'w'), ensure_ascii=False)
with zipfile.ZipFile(f'/content/chunk_{START}.zip', 'w') as z:
    for f in os.listdir('/content/out'): z.write(f'/content/out/{f}', f)
print('done', len(rep), 'ok', sum(r['ok'] for r in rep))
