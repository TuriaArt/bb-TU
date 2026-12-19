"""One bounded Russian phrase per JSON line. stdout is reserved for replies."""
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import textwrap
import wave

import torch
sys.stdin.reconfigure(encoding="utf-8")

torch.set_num_threads(2)
path = Path.home() / ".bb/models/v5_2_ru.pt"
with path.open("rb") as source:
    digest = hashlib.sha256()
    for block in iter(lambda: source.read(1024 * 1024), b""):
        digest.update(block)
    if digest.hexdigest() != "2e637606092c9947617004a19c55782e59393a368cff52a2aec5ccdaf9810ada":
        raise RuntimeError("Unexpected Silero model checksum")
    source.seek(0)
    model = torch.package.PackageImporter(source).load_pickle("tts_models", "model")


NAMES = {
    "gg": "джи джи", "bb": "би би", "desktop": "десктоп",
    "windows": "виндовс", "mac": "мак", "macos": "мак ос",
    "macbook": "макбук", "apple": "эпл", "linux": "линукс",
    "github": "гитхаб", "git": "гит", "python": "пайтон",
    "pytorch": "пайторч", "silero": "силеро", "chatgpt": "чат джи пи ти",
    "openai": "оупен эй ай", "codex": "кодекс", "claude": "клод",
    "api": "эй пи ай", "ai": "эй ай", "http": "эйч ти ти пи",
    "cpu": "си пи ю", "gpu": "джи пи ю", "tts": "ти ти эс",
    "mb": "мегабайт", "gb": "гигабайт", "мб": "мегабайт", "гб": "гигабайт",
    "мс": "миллисекунд", "zip": "зип", "exe": "экзе", "dmg": "ди эм джи",
}
LETTERS = dict(zip("abcdefghijklmnopqrstuvwxyz",
                   "эй би си ди и эф джи эйч ай джей кей эл эм эн оу пи кью ар эс ти ю ви даблъю икс уай зэд".split()))
SMALL = ("ноль один два три четыре пять шесть семь восемь девять десять "
         "одиннадцать двенадцать тринадцать четырнадцать пятнадцать "
         "шестнадцать семнадцать восемнадцать девятнадцать").split()
TENS = ["", ""] + "двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто".split()
HUNDREDS = [""] + "сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот".split()


def number(value):
    if len(value) > 3 or (len(value) > 1 and value.startswith("0")):
        return " ".join(SMALL[int(digit)] for digit in value)
    n = int(value)
    if n < 20:
        return SMALL[n]
    tail = n % 100
    words = [HUNDREDS[n // 100], TENS[tail // 10]]
    if tail % 10 or tail == 10:
        words.append(SMALL[tail if tail < 20 else tail % 10])
    return " ".join(filter(None, words))


def pronounce(match):
    word = match.group()
    if word.lower() in NAMES:
        return NAMES[word.lower()]
    if word[0].isdigit():
        return " точка ".join(number(part) for part in word.split("."))
    if word.isascii():
        return " ".join(LETTERS[c] for c in word.lower())
    return word


def normalize(text):
    text = re.sub(r"(?<=\d),(?=\d)", ".", text)
    text = re.sub(r"[0-9]+(?:\.[0-9]+)*|[a-zA-Z]+|[а-яА-ЯёЁ]+",
                  lambda m: " " + pronounce(m) + " ", text)
    text = re.sub(r"[^а-яА-ЯёЁ.,!? ]", " ", text.replace("%", " процентов "))
    return re.sub(r" +([.,!?])", r"\1", " ".join(text.split())).strip(" ,.")


def synthesize(text):
    pieces = []
    for phrase in textwrap.wrap(normalize(text), width=230):
        if not re.search("[а-яА-ЯёЁ]", phrase):
            continue
        try:
            part = model.apply_tts(text=phrase, speaker="xenia", sample_rate=24000)
        except (ValueError, AttributeError):
            clean = re.sub("[^а-яА-ЯёЁ ]", " ", phrase).strip()
            part = model.apply_tts(text=clean, speaker="xenia", sample_rate=24000)
        if part.numel():
            pieces.append(part)
    if not pieces:
        raise ValueError("No audio")
    audio = torch.cat(pieces)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as out:
        out.setparams((1, 2, 24000, 0, "NONE", ""))
        out.writeframes(audio.clamp(-1, 1).mul(32767).short().numpy().tobytes())
    return base64.b64encode(buf.getvalue()).decode("ascii")


for line in sys.stdin:
    try:
        print(synthesize(json.loads(line)), flush=True)
    except (ValueError, AttributeError):
        print("!text" if "--status" in sys.argv else "", flush=True)
    except Exception:
        print("", flush=True)
