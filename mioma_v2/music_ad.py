"""Звук ролика «Аденомиоз»: праздничная музыка на свадьбе глохнет на боли, стучит сердце;
в медицинской части — спокойный эмбиент и мягкие акценты; голос сверху, музыка под ним тише.
Запуск: python3 music_ad.py   (нужны voice_ad.wav и three/v2/ad/lines.json) → mix_ad.wav;  LANG_CODE=uz — узбекская версия (_uz)"""
import json, os, wave
import numpy as np

LANG = os.environ.get('LANG_CODE', 'ru'); SUF = '' if LANG == 'ru' else '_' + LANG

SR = 44100
J = json.load(open(f'three/v2/ad/lines{SUF}.json')); L = J['lines']; DUR = J['duration']
N = int(SR * DUR); t = np.arange(N) / SR
rng = np.random.default_rng(4)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
at = lambda i, k: L[i]['start'] + (L[i]['end'] - L[i]['start']) * k
mix = np.zeros((N, 2))
def add(x, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR); x = x[: max(0, N - i0)]
    if len(x) == 0: return
    mix[i0:i0 + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4); mix[i0:i0 + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4)

# ---- свадьба: ритм дойры и мелодия в миноре (до начала медицинской части)
t_pain, t_med = L[1]['start'], L[2]['start'] - 0.25
wed = np.zeros(int(SR * t_med))
bpm = 112; beat = 60 / bpm
def drum(f, d, n=0.0):
    k = np.arange(int(SR * d)) / SR
    return (np.sin(2 * np.pi * f * k * (1 + 0.6 * np.exp(-k * 40))) + n * rng.uniform(-1, 1, len(k))) * np.exp(-k * 18)
def put(arr, x, t0, g):
    i0 = int(t0 * SR); x = x[: max(0, len(arr) - i0)]; arr[i0:i0 + len(x)] += x * g
for k in range(int(t_med / (beat / 2))):
    tt = k * beat / 2
    if k % 4 in (0, 3): put(wed, drum(90, 0.25, 0.1), tt, 0.5)
    if k % 2 == 1: put(wed, drum(380, 0.08, 0.6), tt, 0.18)
mel = [69, 72, 74, 76, 74, 72, 71, 72, 69, 67, 69, 72, 71, 69, 67, 69]
for k in range(int(t_med / beat)):
    f = hz(mel[k % len(mel)]); d = beat * 0.95; kk = np.arange(int(SR * d)) / SR
    put(wed, (np.sin(2 * np.pi * f * kk) + 0.35 * np.sin(4 * np.pi * f * kk) + 0.15 * np.sin(6 * np.pi * f * kk)) * np.exp(-kk * 3) * np.minimum(1, kk / 0.02), k * beat, 0.18)
# на боли музыка глохнет: фильтр всё ниже и тише
tw = np.arange(len(wed)) / SR
muff = np.clip((tw - t_pain) / 2.5, 0, 1)
y = np.zeros_like(wed); a = 0.0
for i in range(len(wed)):
    al = 1.0 - 0.985 * muff[i]
    a += al * (wed[i] - a); y[i] = a
wed = y * (1 - 0.55 * muff) * np.clip((t_med - tw) / 0.6, 0, 1)
add(wed, 0.0, 1.0)
# сердцебиение на боли
for k in range(int((t_med - t_pain) / 0.85)):
    tt = t_pain + 0.6 + k * 0.85
    for dt, g in ((0, 0.9), (0.18, 0.6)): add(drum(55, 0.3), tt + dt, 0.55 * g)

# ---- медицина: эмбиент (аккорды из синусов с медленной огибающей)
chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]]
seg_len = 4.0; tt = t_med
while tt < DUR:
    ch = chords[int((tt - t_med) / seg_len) % len(chords)]; d = seg_len + 1.5
    k = np.arange(int(SR * d)) / SR
    env = np.minimum(1, k / 1.5) * np.minimum(1, (d - k) / 1.5)
    x = sum(np.sin(2 * np.pi * hz(n) * k) + 0.5 * np.sin(2 * np.pi * hz(n) * 1.004 * k) for n in ch) * env / 3
    add(x, tt, 0.12, pan=0.2 * np.sin(tt))
    tt += seg_len
def bell(f, d=2.0):
    k = np.arange(int(SR * d)) / SR
    return (np.sin(2 * np.pi * f * k) + 0.4 * np.sin(2 * np.pi * f * 2.7 * k)) * np.exp(-k * 2.2)
def whoosh(d=1.2):
    n = int(SR * d); k = np.arange(n) / SR; x = rng.uniform(-1, 1, n); y = np.zeros(n); a = 0.0
    for i in range(n): a += (0.02 + 0.3 * k[i] / d) * (x[i] - a); y[i] = a
    return y * np.sin(np.pi * k / d) ** 2 * 2.2
add(whoosh(1.4), t_med - 0.9, 0.5)                       # уход «внутрь»
for i, f in ((3, 784), (4, 659), (5, 880), (6, 784), (7, 988)): add(bell(f), L[i]['start'], 0.12)
add(bell(1175, 2.5), at(7, 0.6), 0.12)                    # «матка сохраняется»
for k, f in enumerate((784, 988, 1175, 1568)): add(bell(f), at(8, 0.15) + k * 0.12, 0.09)

# ---- голос и приглушение музыки под ним
with wave.open(f'voice_ad{SUF}.wav') as w:
    v = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
v = np.pad(v, (0, max(0, N - len(v))))[:N]
on = np.zeros(N)
for l in L: on[int(l['start'] * SR):int(l['end'] * SR)] = 1
kk = int(0.3 * SR); cs = np.concatenate([[0], np.cumsum(on)]); i = np.arange(N)
duck = 1 - 0.6 * np.clip((cs[np.minimum(N, i + kk // 2)] - cs[np.maximum(0, i - kk // 2)]) / kk * 1.5, 0, 1)
music = np.tanh(mix * 1.3); music /= np.max(np.abs(music)) / 0.8
fade = np.minimum(1, t / 0.2) * np.clip((DUR - t) / 2.0, 0, 1)
out = music * 0.5 * (duck * fade)[:, None] + v[:, None] * 0.92
out /= np.max(np.abs(out)) / 0.95
with wave.open(f'mix_ad{SUF}.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
print(f'mix_ad{SUF}.wav готов')
