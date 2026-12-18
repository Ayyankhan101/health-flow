"""
Healthflow voice sidecar — the self-hosted multilingual voice pipeline.

Transcribes what the patient said; never replies to them. There is no
language model here and no conversation: questions come from the question
bank inside the app, and this service only turns a recorded clip into text
plus the language it was spoken in (English / Urdu / Pashto, auto-detected).

Pipeline (per the deployment plan):
  1. LID  — facebook/mms-lid-126 inspects the clip, filtered to {eng, urd, pus}
            so closely related languages (Persian/Dari/Hindi) never win.
  2. STT  — facebook/mms-1b-all with the matching language adapter.

Memory: both models are ~1B parameters (~4 GB each as fp32). On the 7.5 GB
production box that also runs Ollama and Postgres, holding both made the
machine swap and a single clip took ~100 s. So the app now sends the language
the patient chose (`language` in the request) and the LID model is NOT loaded
unless VOICE_AUTODETECT=1; without a hint and without LID the clip is read as
English. Warm clips then take a few seconds.

Models are loaded once at startup and adapters for all three languages are
pre-cached, so a request never downloads anything.
"""

import base64
import io
import os
import shutil
import subprocess
import tempfile

# Vercel's only writable disk is /tmp; the models are downloaded there at boot.
if os.environ.get("VERCEL"):
    os.environ.setdefault("HF_HOME", "/tmp/huggingface")

import torch
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

SUPPORTED_LANGS = ("eng", "urd", "pus")
# The ASR tokenizer's vocab names Urdu by script (mms-1b-all lists
# urd-script_arabic / urd-script_devanagari / urd-script_latin), while the
# LID model reports plain ISO 639-3 codes. Map once, here; spoken Urdu in
# the interview is the Arabic-script standard.
ASR_TARGET_BY_LANG = {"eng": "eng", "pus": "pus", "urd": "urd-script_arabic"}
MAX_AUDIO_SECONDS = 30

LID_MODEL_ID = os.environ.get("MMS_LID_MODEL", "facebook/mms-lid-126")
ASR_MODEL_ID = os.environ.get("MMS_ASR_MODEL", "facebook/mms-1b-all")
# Off by default: see the memory note above. Set VOICE_AUTODETECT=1 only on a
# box with RAM to spare for a second 1B-parameter model.
AUTODETECT = os.environ.get("VOICE_AUTODETECT", "0") == "1"

# Match the box: 4 physical cores. Also keeps this from fighting Ollama for
# thread time when both run on the same server.
torch.set_num_threads(int(os.environ.get("TORCH_NUM_THREADS", "4")))

SUFFIX_BY_TYPE = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/mp4": ".m4a",
}


class TranscribeRequest(BaseModel):
    audio_base_64: str = Field(..., description="Recorded answer clip, base64")
    content_type: str = Field(..., description="MIME type of the clip")
    language: str | None = Field(
        default=None, description="Patient's chosen language (eng/urd/pus); skips detection"
    )


class TranscribeResponse(BaseModel):
    language: str
    text: str


app = FastAPI(title="Healthflow voice sidecar", version="1.0.0")

_models: dict = {}


def load_models() -> None:
    """Load LID + ASR once, pre-caching every adapter we support."""
    if _models:
        return
    from transformers import (
        AutoFeatureExtractor,
        AutoProcessor,
        Wav2Vec2ForCTC,
        Wav2Vec2ForSequenceClassification,
    )

    lid_processor = lid_model = None
    if AUTODETECT:
        lid_processor = AutoFeatureExtractor.from_pretrained(LID_MODEL_ID)
        lid_model = Wav2Vec2ForSequenceClassification.from_pretrained(LID_MODEL_ID)

    asr_processor = AutoProcessor.from_pretrained(ASR_MODEL_ID)
    asr_model = Wav2Vec2ForCTC.from_pretrained(ASR_MODEL_ID)

    # Pre-cache adapters at boot so Hugging Face never downloads mid-request.
    for lang in SUPPORTED_LANGS:
        target = ASR_TARGET_BY_LANG.get(lang, lang)
        asr_processor.tokenizer.set_target_lang(target)
        asr_model.load_adapter(target)

    _models.update(
        lid_processor=lid_processor,
        lid_model=lid_model,
        asr_processor=asr_processor,
        asr_model=asr_model,
    )


def ffmpeg_exe() -> str:
    """The ffmpeg on PATH, else the static binary shipped with imageio-ffmpeg
    (hosts such as Vercel have no ffmpeg and no root to install one)."""
    found = shutil.which("ffmpeg")
    if found:
        return found
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def to_wav16k(data: bytes, content_type: str) -> io.BytesIO:
    """ffmpeg converts any accepted container to 16 kHz mono WAV."""
    suffix = SUFFIX_BY_TYPE.get(content_type.split(";")[0].strip().lower(), ".audio")
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as src, \
                tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as dst:
            src.write(data)
            src.flush()
            subprocess.run(
                [
                    ffmpeg_exe(), "-y", "-loglevel", "error",
                    "-i", src.name,
                    "-ac", "1", "-ar", "16000",
                    "-f", "wav", dst.name,
                ],
                check=True,
                capture_output=True,
            )
            with open(dst.name, "rb") as handle:
                return io.BytesIO(handle.read())
    except (subprocess.CalledProcessError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail="invalid_audio") from exc


def load_audio(data: bytes, content_type: str):
    import librosa

    wav = to_wav16k(data, content_type)
    audio, _ = librosa.load(wav, sr=16000)
    if audio.size == 0:
        raise HTTPException(status_code=400, detail="invalid_audio")
    # The plan caps clips at 30 s; a longer file is truncated, never rejected
    # mid-answer — the app stops recording at 30 s anyway.
    limit = int(MAX_AUDIO_SECONDS * 16000)
    if audio.size > limit:
        audio = audio[:limit]
    return audio


def detect_language(audio) -> str:
    """Pick eng / urd / pus from the clip; never let a near-locale win."""
    from transformers import AutoFeatureExtractor  # noqa: F401  (imported for clarity)

    processor = _models["lid_processor"]
    model = _models["lid_model"]
    inputs = processor(audio, sampling_rate=16000, return_tensors="pt")
    with torch.no_grad():
        logits = model(**inputs).logits

    id2label = model.config.id2label
    best_lang = "eng"
    best_score = float("-inf")
    for index, score in enumerate(logits[0]):
        # LID labels may carry a script suffix (urd-script_arabic); the
        # interview only cares about the base language.
        lang_code = id2label[index].split("-")[0]
        if lang_code in SUPPORTED_LANGS and score.item() > best_score:
            best_score = score.item()
            best_lang = lang_code
    return best_lang


def transcribe(audio, lang: str) -> str:
    processor = _models["asr_processor"]
    model = _models["asr_model"]
    target = ASR_TARGET_BY_LANG.get(lang, lang)
    model.load_adapter(target)
    processor.tokenizer.set_target_lang(target)
    inputs = processor(audio, sampling_rate=16000, return_tensors="pt")
    with torch.no_grad():
        logits = model(**inputs).logits
    ids = torch.argmax(logits, dim=-1)[0]
    return processor.decode(ids).strip()


@app.on_event("startup")
def _startup() -> None:
    load_models()


@app.get("/health")
def health() -> dict:
    return {"ok": True, "models_loaded": bool(_models)}


@app.post("/transcribe", response_model=TranscribeResponse)
def handle_transcribe(request: TranscribeRequest) -> TranscribeResponse:
    try:
        data = base64.b64decode(request.audio_base_64, validate=True)
    except Exception as exc:  # noqa: BLE001 — any decode failure is a bad clip
        raise HTTPException(status_code=400, detail="invalid_audio") from exc
    if not data:
        raise HTTPException(status_code=400, detail="invalid_audio")

    audio = load_audio(data, request.content_type)
    if request.language in SUPPORTED_LANGS:
        lang = request.language
    elif _models.get("lid_model") is not None:
        lang = detect_language(audio)
    else:
        lang = "eng"
    text = transcribe(audio, lang)
    return TranscribeResponse(language=lang, text=text)
