# Healthflow voice sidecar

The self-hosted multilingual voice pipeline from the voice plan: it turns a
patient's recorded answer into text plus the language it was spoken in
(English / Urdu / Pashto, auto-detected). It **transcribes only** — there is
no language model here and it never replies to the patient; questions come
from the question bank inside the app.

## Pipeline

1. **LID** — `facebook/mms-lid-126` inspects the clip and the answer is
   filtered to `{eng, urd, pus}` so a closely related language (Persian,
   Dari, Hindi) can never win.
2. **STT** — `facebook/mms-1b-all` transcribes with the matching language
   adapter. Adapters for all three languages are pre-cached at startup, so a
   request never downloads anything.

The app calls it from `src/packages/speech` (`SPEECH_PROVIDER=local`,
`VOICE_SIDECAR_URL=http://127.0.0.1:8090`).

## API

```
POST /transcribe
{"audio_base_64": "<clip>", "content_type": "audio/webm"}
→ 200 {"language": "pus", "text": "زه نیمه لرسم"}
→ 400 {"detail": "invalid_audio"}
```

`GET /health` → `{"ok": true, "models_loaded": true}`.

## Run it on the 8 GB server

```bash
sudo apt update && sudo apt install -y ffmpeg python3-venv git curl
curl -fsSL https://ollama.com/install.sh | sh        # local text brain (optional)
python3 -m venv .venv && . .venv/bin/activate
pip install -r voice/requirements.txt
# First run downloads the two MMS models (~1.5 GB total).
uvicorn voice.pipeline:app --host 127.0.0.1 --port 8090
```

4 GB RAM is enough for inference; add 4 GB of swap if the box has less than
8 GB. `TORCH_NUM_THREADS` (default 4) keeps this from fighting Ollama for
CPU time when both run on the same machine.

The app's `.env` for that server:

```
SPEECH_PROVIDER=local
VOICE_SIDECAR_URL=http://127.0.0.1:8090
LLM_PROVIDER=ollama            # optional: qwen2.5:3b extracts slots only
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:3b
```

> The Ollama step (plan step 3) is wired as an **extraction provider** only:
> it fills structured report slots from what the patient said. It is never
> used to answer a patient — that would break the non-diagnostic boundary.

## Notes

- Clips are capped at 30 s (the recorder stops itself; longer files are
  truncated, never rejected mid-answer).
- Sample rate is forced to 16 kHz mono by ffmpeg; any accepted container
  (`webm`, `ogg`, `wav`, `mp3`, `mp4`) works.
- The service binds to `127.0.0.1` by default — keep it behind the app's
  same-origin guard; never expose it directly to the internet.
