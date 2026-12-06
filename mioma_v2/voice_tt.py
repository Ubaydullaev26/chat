"""Озвучка «Ой, а сколько месяцев?» (миома и большой живот): две подруги, нейроголос Microsoft Svetlana с разной высотой.

Запуск:  python3 voice.py            (нужно: pip install edge-tts numpy, ffmpeg, доступ к speech.platform.bing.com)
         LANG_CODE=uz python3 voice.py   — узбекская версия: voice_uz.wav, lines_uz.json, cues_uz.json
Выход:   voice_tt.wav — дорожка голоса;  three/v2/tt/lines.json — реплики: кто, когда, текст, громкость для рта (30 к/с).
"""
import asyncio, json, os, subprocess, wave
import numpy as np
import edge_tts

SR, FPS = 44100, 30
VOICES = {  # кто: (голос, темп, высота)
    "aunt": ("ru-RU-SvetlanaNeural", "-6%", "-14Hz"),
    "doc": ("ru-RU-DmitryNeural", "+0%", "+0Hz"),
    "nar": ("ru-RU-SvetlanaNeural", "+2%", "+0Hz"),
    "dil": ("ru-RU-SvetlanaNeural", "+6%", "+14Hz"),
    "mad": ("ru-RU-SvetlanaNeural", "+2%", "-6Hz"),
}
# кто, текст, пометки для экрана
LINES = [
    ("aunt", "Ой, Мадина! Сколько месяцев? Когда рожаешь?", {}),
    ("mad", "Я… не беременна.", {}),
    ("mad", "Живот растёт, месячные — как кровотечение. Я думала, это просто вес.", {}),
    ("doc", "Это миома. Матка увеличена, как на четырнадцатой неделе беременности.", {}),
    ("doc", "Узлы растут, матка увеличивается и давит на мочевой пузырь. Отсюда большой живот, частые походы в туалет и тяжесть внизу живота.", {"shot": "grow"}),
    ("doc", "Но удалять матку не обязательно. Есть эмболизация маточных артерий — без разреза, через прокол на руке.", {"shot": "xray"}),
    ("doc", "Узлы перестают получать кровь и постепенно уменьшаются. Живот уходит, а матка сохраняется.", {"shot": "shrink"}),
    ("aunt", "Ой, Мадина, похудела?", {}),
    ("mad", "Нет, тётя. Вылечилась.", {}),
]
LANG = os.environ.get("LANG_CODE", "ru")
SUF = "" if LANG == "ru" else "_" + LANG
START, GAP_AFTER = 0.2, {"dil": 0.3, "mad": 0.35, "nar": 0.45, "aunt": 0.3, "doc": 0.4}
TAIL = 3.2

async def tts_once(text, who):
    v, rate, pitch = VOICES[who]
    c = edge_tts.Communicate(text, v, rate=rate, pitch=pitch, proxy=os.environ.get("HTTPS_PROXY"))
    data = b""
    async for ch in c.stream():
        if ch["type"] == "audio":
            data += ch["data"]
    return data

async def tts(text, who):
    # удачные ответы кладём в кэш: сервис иногда не отвечает, и повторный запуск не должен заново просить всё
    import hashlib
    v, rate, pitch = VOICES[who]
    key = hashlib.sha1(f"{v}|{rate}|{pitch}|{text}".encode()).hexdigest()[:16]
    path = os.path.join("voice_cache", key + ".mp3")
    if os.path.exists(path):
        return open(path, "rb").read()
    for i in range(12):
        try:
            data = await tts_once(text, who)
            os.makedirs("voice_cache", exist_ok=True)
            open(path, "wb").write(data)
            return data
        except edge_tts.exceptions.NoAudioReceived:
            await asyncio.sleep(4 * (i + 1))
    raise RuntimeError("озвучка не ответила: " + text)

clips = []
for who, text, _ in LINES:
    mp3 = asyncio.run(tts(text, who))
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", str(SR), "pipe:1"],
                         input=mp3, capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, "<i2").astype(np.float64) / 32768
    idx = np.where(np.abs(x) > 0.01)[0]
    x = x[max(0, idx[0] - int(.08 * SR)): idx[-1] + 2500]
    clips.append(x / (np.max(np.abs(x)) + 1e-9) * 0.95)

out_lines, t = [], START
for (who, text, extra), x in zip(LINES, clips):
    dur = len(x) / SR
    # громкость по кадрам (RMS окна 1/30 с), сжатая в 0…1 — для открытия рта
    hop = SR // FPS
    env = [float(np.sqrt(np.mean(x[i:i + hop] ** 2))) for i in range(0, len(x), hop)]
    m = max(env) or 1
    env = [round(min(1, (e / m) ** 0.7 * 1.15), 3) for e in env]
    out_lines.append({"who": who, "text": text, "start": round(t, 3), "end": round(t + dur, 3), "env": env, **extra})
    t += dur + GAP_AFTER[who]
total = round(t - GAP_AFTER[LINES[-1][0]] + TAIL, 3)

audio = np.zeros(int(SR * total) + 1)
for L, x in zip(out_lines, clips):
    i0 = int(L["start"] * SR); audio[i0:i0 + len(x)] += x[:len(audio) - i0]
with wave.open(f"voice_tt{SUF}.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
json.dump({"duration": total, "lines": out_lines}, open(f"three/v2/tt/lines{SUF}.json", "w"), ensure_ascii=False)
json.dump({"end": total}, open(f"three/v2/tt/cues{SUF}.json", "w"))
for L in out_lines:
    print(f'{L["start"]:6.2f}–{L["end"]:6.2f}  {L["who"]}: {L["text"]}')
print(f"Длительность: {total:.2f} с")
