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

Optional `"language": "eng" | "urd" | "pus"` skips language detection (see the
memory note below). `GET /health` → `{"ok": true, "models_loaded": true}`.

## Run it on the 8 GB server

Lessons from bringing this up on the production box (Arch, 4 cores / 7.5 GB
RAM, no root) — follow these to avoid the traps we hit:

```bash
# 1. CPU-only torch. The default index pulls the full CUDA stack (~2.5 GB of
#    nvidia wheels) and blows a small /tmp: pip extracts wheels into TMPDIR,
#    and /tmp there is a 3.8 GB tmpfs. Point TMPDIR at home and skip CUDA.
python3 -m venv .venv-voice
mkdir -p ~/.pip-tmp
TMPDIR=$HOME/.pip-tmp .venv-voice/bin/pip install torch \
  --index-url https://download.pytorch.org/whl/cpu
TMPDIR=$HOME/.pip-tmp .venv-voice/bin/pip install -r voice/requirements.txt

# 2. ffmpeg must be on the sidecar's PATH. Without it every /transcribe
#    returns 400 invalid_audio (the error looks like a bad clip, not a
#    missing binary). No root? Drop a static build in ~/.local/bin.
curl -fsSL <static-ffmpeg-url> -o ~/.local/bin/ffmpeg && chmod +x ~/.local/bin/ffmpeg

# 3. PREFERRED: install it as a systemd service so it starts on boot and
#    restarts on a crash: `bash scripts/install-voice-service.sh` (asks for the
#    server password once). Manual launch, as a plain user:
#    linger is off, so nohup is the only option.
cd /srv/healthflow && PATH="$HOME/.local/bin:$PATH" \
  nohup .venv-voice/bin/uvicorn voice.pipeline:app \
  --host 127.0.0.1 --port 8090 > ~/voice-sidecar.log 2>&1 &
```

First boot downloads the two MMS models (~5 GB in `~/.cache/huggingface` —
bigger than the plan's estimate; MMS ships per-language adapter weights) and
takes a few minutes; `GET /health` returning
`{"ok":true,"models_loaded":true}` means it is ready. Subsequent starts load
from cache in under a minute.

`mms-1b-all` names Urdu **by script** (`urd-script_arabic`), not plain `urd`,
while `mms-lid-126` reports plain ISO codes — `voice/pipeline.py` maps between
them (`ASR_TARGET_BY_LANG`), and LID labels are stripped of script suffixes.
Do not "simplify" that map back; the pre-cache loop crashes at startup without
it.

**Memory trap (measured on the production box):** `mms-lid-126` and `mms-1b-all`
are both ~1B parameters (~4 GB each, 7.3 GB of files). Holding both on a 7.5 GB
machine that also runs Ollama and Postgres filled the swap and a 3-second clip
took ~100 s (first calls page weights back in from disk; the second call of the
same process took 9 s). The app therefore sends the patient's chosen language as
`language` in the request body and the sidecar does **not** load the LID model
unless you start it with `VOICE_AUTODETECT=1`. With the hint, warm clips take a
few seconds and the app's local provider waits up to 120 s for a cold first one.
Only enable auto-detect on a box with RAM to spare.

4 GB RAM is enough for inference; add 4 GB of swap if the box has less than
8 GB. `TORCH_NUM_THREADS` (default 4) keeps this from fighting Ollama for
CPU time when both run on the same machine.

Ollama for plan step 3: `qwen2.5:3b` (~2 GB). The app sends
`keep_alive: "30m"` so the weights stay resident across interview turns —
without it a CPU box reloads for ~31 s after every idle window; warm
extraction runs4.5–10 s (the full 13-slot prompt is heavier than a toy
request). Warm it with one throwaway `/api/chat` call before running the
e2e suite against production.

The app's `.env` for that server:

```
SPEECH_PROVIDER=local
VOICE_SIDECAR_URL=http://127.0.0.1:8090
LLM_PROVIDER=ollama,groq        # local-first, cloud fallback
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
