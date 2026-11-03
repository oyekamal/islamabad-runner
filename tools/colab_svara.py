"""Colab T4: svara-tts-v1 (Orpheus-style, Hindi voices, emotion tags) -> wavs. Hindi script reads as Urdu speech.
usage in Colab: LINES=[(id,who,devanagari)], TAGS per who; writes /content/out/<id>_v<k>.wav"""
import subprocess, sys, os, json
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'snac', 'soundfile'], check=True)
import torch, numpy as np, soundfile as sf
from transformers import AutoTokenizer, AutoModelForCausalLM
from snac import SNAC
M = 'kenpath/svara-tts-v1'
tok = AutoTokenizer.from_pretrained(M); model = AutoModelForCausalLM.from_pretrained(M, torch_dtype=torch.float16).cuda().eval()
snac = SNAC.from_pretrained('hubertsiuzdak/snac_24khz').eval().cuda()
SOH, EOH, EOT, SOA, SOS, EOS, AUD = 128259, 128260, 128009, 128261, 128257, 128258, 128266
CAST = {'ranger': ('Hindi (Male)', '<anger>'), 'rider': ('Hindi (Male)', '<happy>')}
def gen(text, who, seed, temp=0.7):
    spk, tag = CAST[who]
    ids = tok(f'{spk}: {text} {tag}', return_tensors='pt', add_special_tokens=False).input_ids[0].tolist()
    inp = torch.tensor([[SOH, 156939] + ids + [EOH, EOT, SOA, SOS]]).cuda()
    torch.manual_seed(seed)
    with torch.inference_mode():
        out = model.generate(inp, max_new_tokens=1400, do_sample=True, temperature=temp, top_p=0.95, repetition_penalty=1.1, eos_token_id=EOS)
    t = [x for x in out[0, inp.shape[1]:].tolist() if x >= AUD]
    t = t[:len(t) // 7 * 7]
    if not t: return None
    codes = [x - AUD - (i % 7) * 4096 for i, x in enumerate(t)]
    f = torch.tensor(codes).view(-1, 7)
    c = [f[:, 0][None], f[:, [1, 4]].reshape(1, -1), f[:, [2, 3, 5, 6]].reshape(1, -1)]
    c = [x.clamp(0, 4095).cuda() for x in c]
    with torch.inference_mode(): a = snac.decode(c)
    return a.squeeze().float().cpu().numpy()
os.makedirs('/content/out', exist_ok=True)
for (i, who, text) in LINES:
    for k in range(VARIANTS):
        a = gen(text, who, 100 + k)
        if a is not None: sf.write(f'/content/out/{i}_v{k}.wav', a, 24000); print(i, k, round(len(a) / 24000, 2), 's')
