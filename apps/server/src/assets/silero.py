"""One bounded Russian phrase per JSON line. stdout is reserved for replies."""
import base64
import hashlib
import io
import json
from pathlib import Path
import sys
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


def synthesize(text):
    audio = model.apply_tts(text=text, speaker="xenia", sample_rate=24000)
    if not audio.numel():
        raise ValueError("No audio")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as out:
        out.setparams((1, 2, 24000, 0, "NONE", ""))
        out.writeframes(audio.clamp(-1, 1).mul(32767).short().numpy().tobytes())
    return base64.b64encode(buf.getvalue()).decode("ascii")


for line in sys.stdin:
    try:
        print(synthesize(json.loads(line)), flush=True)
    except Exception:
        print("", flush=True)
