#!/usr/bin/env bash
# Restarts the Healthflow voice sidecar on the server from the rebuilt venv,
# with the new code (language hint, no language-detection model).
ssh myserver 'PID=$(ss -ltnp | grep ":8090 " | grep -o "pid=[0-9]*" | head -1 | cut -d= -f2); echo "stopping old pid: $PID"; [ -n "$PID" ] && kill $PID; sleep 5; cd /srv/healthflow && (HF_HUB_OFFLINE=1 PATH="$HOME/.local/bin:$PATH" setsid nohup .venv-voice/bin/uvicorn voice.pipeline:app --host 127.0.0.1 --port 8090 > ~/voice-sidecar.log 2>&1 < /dev/null &); for i in $(seq 1 60); do curl -s -m 3 http://127.0.0.1:8090/health | grep -q "models_loaded\":true" && break; sleep 4; done; curl -s -m 3 http://127.0.0.1:8090/health; echo; free -m | sed -n 2,3p' < /dev/null
