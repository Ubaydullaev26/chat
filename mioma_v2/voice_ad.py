"""Озвучка «Аденомиоз» (реалистичный ролик): две подруги, нейроголос Microsoft Svetlana с разной высотой.

Запуск:  python3 voice.py            (нужно: pip install edge-tts numpy, ffmpeg, доступ к speech.platform.bing.com)
         LANG_CODE=uz python3 voice.py   — узбекская версия: voice_uz.wav, lines_uz.json, cues_uz.json
Выход:   voice_ad.wav — дорожка голоса;  three/v2/ad/lines.json — реплики: кто, когда, текст, громкость для рта (30 к/с).
"""
import asyncio, json, os, subprocess, wave
import numpy as np
import edge_tts

SR, FPS = 44100, 30
VOICES = {  # кто: (голос, темп, высота)
    "nar": ("ru-RU-SvetlanaNeural", "+2%", "+0Hz"),
    "dil": ("ru-RU-SvetlanaNeural", "+6%", "+14Hz"),
    "mad": ("ru-RU-SvetlanaNeural", "+2%", "-6Hz"),
}
# кто, текст, пометки для экрана
LINES = [
    ("nar", "Свадьба подруги. Музыка, танцы… а у меня — первый день месячных.", {"shot": "wedding"}),
    ("nar", "Боль такая, что темнеет в глазах. И так — каждый месяц.", {"shot": "pain"}),
    ("nar", "Это не норма. Такая боль может быть признаком аденомиоза.", {"shot": "uterus"}),
    ("nar", "Внутренний слой матки — эндометрий — врастает в её мышечную стенку.", {"shot": "cut"}),
    ("nar", "Во время месячных эти участки кровоточат прямо внутри стенки. Отсюда сильная боль, обильные месячные и увеличенная матка.", {"shot": "bleed"}),
    ("nar", "Аденомиоз видно на УЗИ или МРТ.", {"shot": "mri"}),
    ("nar", "Помимо гормонов и операции есть эмболизация маточных артерий.", {"shot": "ema1"}),
    ("nar", "Через прокол на руке врач перекрывает сосуды, которые питают поражённую ткань. У многих женщин боль и кровотечения заметно уменьшаются, а матка сохраняется.", {"shot": "ema2"}),
    ("nar", "Подходит ли метод — решает врач после обследования. Напишите в комментариях, расскажем подробнее.", {"shot": "end"}),
]
LANG = os.environ.get("LANG_CODE", "ru")
SUF = "" if LANG == "ru" else "_" + LANG
if LANG == "uz":
    VOICES = {"nar": ("uz-UZ-MadinaNeural", "+0%", "+0Hz")}
    LINES = [
        ("nar", "Dugonamning to‘yi. Musiqa, raqs… menda esa hayzning birinchi kuni.", {"shot": "wedding"}),
        ("nar", "Og‘riq shunchalik kuchliki, ko‘zim qorong‘ilashib ketadi. Va bu har oy takrorlanadi.", {"shot": "pain"}),
        ("nar", "Bu normal emas. Bunday og‘riq adenomioz belgisi bo‘lishi mumkin.", {"shot": "uterus"}),
        ("nar", "Bachadonning ichki qavati — endometriy — uning mushak devoriga o‘sib kiradi.", {"shot": "cut"}),
        ("nar", "Hayz paytida bu joylardan devorning ichida qon ketadi. Shuning uchun kuchli og‘riq, mo‘l hayz bo‘ladi va bachadon kattalashadi.", {"shot": "bleed"}),
        ("nar", "Adenomiozni ultratovush tekshiruvi yoki MRT orqali aniqlash mumkin.", {"shot": "mri"}),
        ("nar", "Gormonlar va operatsiyadan tashqari bachadon arteriyalari embolizatsiyasi ham bor.", {"shot": "ema1"}),
        ("nar", "Qo‘ldagi kichik teshik orqali shifokor zararlangan to‘qimani oziqlantiradigan tomirlarni berkitadi. Ko‘p ayollarda og‘riq va qon ketish sezilarli kamayadi, bachadon esa saqlanib qoladi.", {"shot": "ema2"}),
        ("nar", "Bu usul sizga mos keladimi — buni shifokor tekshiruvdan keyin hal qiladi. Izohlarda yozing, batafsil aytib beramiz.", {"shot": "end"}),
    ]
START, GAP_AFTER = 0.25, {"dil": 0.3, "mad": 0.22, "nar": 0.45}
TAIL = 2.4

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
with wave.open(f"voice_ad{SUF}.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
json.dump({"duration": total, "lines": out_lines}, open(f"three/v2/ad/lines{SUF}.json", "w"), ensure_ascii=False)
json.dump({"end": total}, open(f"three/v2/ad/cues{SUF}.json", "w"))
for L in out_lines:
    print(f'{L["start"]:6.2f}–{L["end"]:6.2f}  {L["who"]}: {L["text"]}')
print(f"Длительность: {total:.2f} с")
