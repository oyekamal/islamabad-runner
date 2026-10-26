#!/usr/bin/env python3
"""Microsoft Urdu neural voices (edge-tts) -> energetic, in-motion banter clips.

Run with the venv that has edge-tts, numpy, scipy:  ~/ir_edge_venv/bin/python tools/ms_voice.py --audition OUTDIR

Two different people: the RANGER is Asad (ur-PK), pitched down and slower, running and out of breath; the RIDER is
Salman (ur-IN), pitched up and quick, shouting over a bike engine. The line is split into phrases and each is spoken
a little higher and louder than the one before (an excited rise), with the last phrase landed hardest. Then a shout
treatment (presence boost, compression, soft clip) and a quiet scene bed: footsteps + breath for the ranger, engine +
wind for the rider. Everything stays mono and short; the bed sits ~25 dB under the voice so it reads as "happening"
without fighting the game's own music and sfx."""
import asyncio, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
import edge_tts
from scipy import signal

SR = 24000
CAST = {   # voice, base pitch Hz, base rate %, rise per phrase Hz, last-phrase kick Hz
    'ranger': dict(voice='ur-PK-AsadNeural',  pitch=-10, rate=22, rise=3, kick=8,  vol=18, gap=0.16),
    'rider':  dict(voice='ur-IN-SalmanNeural', pitch=+16, rate=30, rise=4, kick=10, vol=18, gap=0.07),
}

def phrases(text):
    parts = re.findall(r'[^،۔!؟?,]+[،۔!؟?,]?', text)
    return [p.strip() for p in parts if p.strip()]

def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

async def speak(text, who, tmp):
    c = CAST[who]; ps = phrases(text); out = []
    for i, p in enumerate(ps):
        last = i == len(ps) - 1
        pitch = c['pitch'] + c['rise'] * i + (c['kick'] if last else 0)
        vol = c['vol'] + (12 if last else 0)
        f = Path(tmp) / f'p{i}.mp3'
        await edge_tts.Communicate(p, c['voice'], pitch=f'{pitch:+d}Hz', rate=f'{c["rate"] + (4 if last else 0):+d}%', volume=f'{vol:+d}%').save(str(f))
        out.append(decode(f))
    return out

def trim(a, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    return a[idx[0]:idx[-1] + 1] if len(idx) else a

def breath(n, rng):
    x = rng.standard_normal(n); b, a = signal.butter(2, [900 / (SR / 2), 4500 / (SR / 2)], 'band')
    y = signal.lfilter(b, a, x) * np.hanning(n); return y / (np.abs(y).max() + 1e-9)

def assemble(chunks, who, rng):
    gap = int(CAST[who]['gap'] * SR); out = []
    for i, ch in enumerate(chunks):
        out.append(trim(ch))
        if i < len(chunks) - 1:
            g = np.zeros(gap, dtype=np.float32)
            if who == 'ranger': g += 0.07 * breath(gap, rng).astype(np.float32)    # panting between phrases
            out.append(g)
    return np.concatenate(out)

def shout(a):
    """Presence boost + compression + soft clip, so it reads as shouted, not read."""
    sos = signal.butter(2, 140 / (SR / 2), 'high', output='sos'); a = signal.sosfilt(sos, a)
    f, g = 3000 / (SR / 2), 3.5
    b, aa = signal.iirpeak(f, 1.3); a = a + (g - 1) * 0.35 * signal.lfilter(b, aa, a)
    a = a / (np.abs(a).max() + 1e-9)
    a = np.tanh(2.2 * a) / np.tanh(2.2)
    return a.astype(np.float32)

def bed(n, who, rng):
    t = np.arange(n) / SR
    if who == 'rider':      # bike engine (firing pulses) + wind
        f0 = 62 + 6 * np.sin(2 * np.pi * 0.7 * t)
        eng = sum(np.sin(2 * np.pi * np.cumsum(f0 * k) / SR) / k for k in (1, 2, 3, 4)) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 15 * t)))
        sos = signal.butter(3, 500 / (SR / 2), 'low', output='sos'); eng = signal.sosfilt(sos, eng)
        wind = signal.sosfilt(signal.butter(2, [200 / (SR / 2), 2200 / (SR / 2)], 'band', output='sos'), rng.standard_normal(n)) * (0.7 + 0.3 * np.sin(2 * np.pi * 1.3 * t))
        x = 0.7 * eng / (np.abs(eng).max() + 1e-9) + 0.5 * wind / (np.abs(wind).max() + 1e-9)
    else:                   # running footsteps, boots on tarmac
        x = np.zeros(n)
        step = int(0.29 * SR); th = signal.sosfilt(signal.butter(2, 320 / (SR / 2), 'low', output='sos'), rng.standard_normal(int(0.07 * SR))) * np.exp(-np.arange(int(0.07 * SR)) / (0.015 * SR))
        for k in range(0, n - len(th), step):
            x[k:k + len(th)] += th * (1.0 if (k // step) % 2 == 0 else 0.8)
        x = x / (np.abs(x).max() + 1e-9)
    return x.astype(np.float32)

def render_natural(text, who, out_wav, seed=7):
    """Whole line in one breath, no clipping or compression: just a lower/higher pitch, a touch quicker, and a quiet scene."""
    rng = np.random.default_rng(seed); c = CAST[who]
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / 'n.mp3'
        asyncio.run(edge_tts.Communicate(text, c['voice'], pitch=f'{c["pitch"] // 2:+d}Hz', rate=f'{c["rate"] // 2:+d}%', volume='+10%').save(str(f)))
        v = trim(decode(f))
    v = np.concatenate([np.zeros(int(0.1 * SR), np.float32), v, np.zeros(int(0.2 * SR), np.float32)])
    b = bed(len(v), who, rng); rms = lambda x: np.sqrt((x ** 2).mean()) + 1e-9
    mix = v + b * (rms(v) / rms(b)) * (0.05 if who == 'rider' else 0.06)
    mix = mix / (np.abs(mix).max() + 1e-9) * 0.9
    raw = Path(out_wav).with_suffix('.raw.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', str(raw)], input=mix.astype(np.float32).tobytes(), check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(raw), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ac', '1', str(out_wav)], check=True); raw.unlink()

def warp(v, rate):
    """Play v with a time-varying speed (rate array, 1.0 = unchanged): Doppler-style pitch glide."""
    pos = np.cumsum(rate); pos = pos[pos < len(v) - 1]
    return np.interp(pos, np.arange(len(v)), v).astype(np.float32)

def vibrato(v, hz, depth_ms, rng_phase=0.0):
    """Pitch wobble at `hz` (running stride / engine vibration): small time-varying delay."""
    t = np.arange(len(v)) / SR
    pos = np.arange(len(v)) + depth_ms / 1000 * SR * np.sin(2 * np.pi * hz * t + rng_phase)
    return np.interp(np.clip(pos, 0, len(v) - 1), np.arange(len(v)), v).astype(np.float32)

def render_motion(text, who, out_wav, seed=7):
    """The natural voice, moving: no added noise at all, only what a moving speaker does to a voice.
    ranger: stride bounce (loudness + pitch wobble at 3.4 steps/s), breathy gaps, getting closer through the line.
    rider: wind buffeting (irregular fast tremolo), engine vibration, pulling away (quieter, duller, Doppler pitch drop)."""
    rng = np.random.default_rng(seed); c = CAST[who]
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / 'n.mp3'
        asyncio.run(edge_tts.Communicate(text, c['voice'], pitch=f'{c["pitch"] // 2:+d}Hz', rate=f'{c["rate"] // 2 + 4:+d}%', volume='+10%').save(str(f)))
        v = trim(decode(f))
    n = len(v); t = np.arange(n) / SR; u = np.linspace(0, 1, n)
    if who == 'ranger':
        v = vibrato(v, 3.4, 0.35)
        v = v * (0.78 + 0.22 * np.sin(2 * np.pi * 3.4 * t + 1.0) ** 2 * 1.4)             # footfall bounce in the loudness
        dull = signal.sosfilt(signal.butter(2, 2600 / (SR / 2), 'low', output='sos'), v)     # far at first, closer by the end
        v = dull * (1 - u) + v * u
        v = v * (10 ** ((-5 + 7 * u) / 20))                                                # approaching: -5 dB -> +2 dB
        v = np.concatenate([v, np.zeros(int(0.1 * SR), np.float32)])
    else:
        gust = signal.sosfilt(signal.butter(2, 14 / (SR / 2), 'low', output='sos'), rng.standard_normal(n)); gust = gust / (np.abs(gust).max() + 1e-9)
        v = v * (0.84 + 0.16 * gust) * (0.93 + 0.07 * np.sin(2 * np.pi * 11 * t))            # wind buffet + engine shudder
        v = vibrato(v, 9.0, 0.18)
        v = warp(np.concatenate([v, np.zeros(int(0.15 * SR), np.float32)]), np.linspace(1.012, 0.968, n + int(0.15 * SR))[:n + int(0.15 * SR)])
        m = len(v); uu = np.linspace(0, 1, m)
        dull = signal.sosfilt(signal.butter(2, 2200 / (SR / 2), 'low', output='sos'), v)
        v = v * (1 - 0.6 * uu) + dull * 0.6 * uu                                           # air absorption as he pulls away
        v = v * (10 ** ((1 - 5 * uu) / 20))                                                # receding: +1 dB -> -4 dB
    v = np.concatenate([np.zeros(int(0.08 * SR), np.float32), v.astype(np.float32)])
    v = v / (np.abs(v).max() + 1e-9) * 0.9
    raw = Path(out_wav).with_suffix('.raw.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', str(raw)], input=v.tobytes(), check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(raw), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ac', '1', str(out_wav)], check=True); raw.unlink()

SFX = Path(__file__).resolve().parent.parent / 'assets' / 'sfx_cc0'     # real CC0 recordings from freesound.org (see README there)

def load_sfx(name):
    return decode(SFX / name)

def window(x, n, rng, lo=0.0, hi=1.0):
    a = int(len(x) * lo); b = int(len(x) * hi) - n
    st = int(rng.integers(a, max(a + 1, b))); return x[st:st + n].copy()

def fade(x, ms=90):
    k = int(ms / 1000 * SR); k = min(k, len(x) // 2); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); return x

def render_scene(text, who, out_wav, seed=7, whistle=False):
    """The motion voice over REAL recordings: a single-cylinder bike engine under the rider, running boots on asphalt
    under the ranger (with the same bike engine far ahead of him), optional police whistle before the ranger's line."""
    rng = np.random.default_rng(seed)
    tmp_wav = Path(out_wav).with_suffix('.voice.wav'); render_motion(text, who, tmp_wav, seed)
    v = decode(tmp_wav); tmp_wav.unlink()
    n = len(v); rms = lambda x: np.sqrt((x ** 2).mean()) + 1e-9
    eng = fade(window(load_sfx('single_cyl.mp3'), n, rng, 0.15, 0.85))
    if who == 'rider':
        bed = eng * (rms(v) / rms(eng)) * 0.30
    else:
        boots = fade(window(load_sfx('run_street.mp3'), n, rng, 0.05, 0.9))
        far = signal.sosfilt(signal.butter(2, 900 / (SR / 2), 'low', output='sos'), eng)         # the bike, far ahead
        bed = boots * (rms(v) / rms(boots)) * 0.26 + far * (rms(v) / rms(far)) * 0.10
    mix = v + bed
    if whistle and who == 'ranger':
        w = load_sfx('whistle.mp3'); e = np.convolve(w ** 2, np.ones(int(0.5 * SR)) / int(0.5 * SR), 'same'); c = int(np.argmax(e))
        blast = fade(w[max(0, c - int(0.4 * SR)):c + int(0.4 * SR)].copy(), 40)
        mix = np.concatenate([blast * (rms(v) / rms(blast)) * 0.9, np.zeros(int(0.12 * SR), np.float32), mix])
    mix = mix / (np.abs(mix).max() + 1e-9) * 0.92
    raw = Path(out_wav).with_suffix('.raw.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', str(raw)], input=mix.astype(np.float32).tobytes(), check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(raw), '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ac', '1', str(out_wav)], check=True); raw.unlink()

def render(text, who, out_wav, seed=7):
    rng = np.random.default_rng(seed)
    with tempfile.TemporaryDirectory() as tmp:
        chunks = asyncio.run(speak(text, who, tmp))
    v = shout(assemble(chunks, who, rng))
    pad = int(0.12 * SR); v = np.concatenate([np.zeros(pad, np.float32), v, np.zeros(int(0.2 * SR), np.float32)])
    b = bed(len(v), who, rng); rms = lambda x: np.sqrt((x ** 2).mean()) + 1e-9
    mix = v + b * (rms(v) / rms(b)) * (0.075 if who == 'rider' else 0.09)        # ~ -22 dB under the voice
    mix = mix / (np.abs(mix).max() + 1e-9) * 0.95
    raw = Path(out_wav).with_suffix('.raw.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', str(raw)], input=mix.astype(np.float32).tobytes(), check=True)
    fx = 'aecho=0.8:0.55:45|90:0.22|0.12,' if who == 'ranger' else ''     # the ranger is a little further away, behind
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(raw), '-af', fx + 'loudnorm=I=-15:TP=-1.5:LRA=8', '-ac', '1', str(out_wav)], check=True)
    raw.unlink()

if __name__ == '__main__':
    if '--audition' in sys.argv:
        out = Path(sys.argv[sys.argv.index('--audition') + 1]); out.mkdir(parents=True, exist_ok=True)
        L = [('ranger_1', 'ranger', 'رک جاؤ استاد، ڈنر کا وقت ہے!'), ('rider_1', 'rider', 'گیم میں چکن ڈنر مل گیا، گھر میں تو دال ہے!'),
             ('ranger_2', 'ranger', 'رک جاؤ ننھے استاد، چائے پلاؤں گا!'), ('rider_2', 'rider', 'ساتھ پاپے بھی ہوں تو بائیک خود رک جائے گی!')]
        for n, w, t in L:
            render(t, w, out / f'{n}.wav'); print('ok', n)
