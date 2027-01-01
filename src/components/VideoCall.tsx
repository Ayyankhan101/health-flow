"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { IceServer } from "@/lib/server/call";
import type { Locale } from "@/packages/clinical-protocol";
import { FINAL, mediaProblem } from "./call-end";
import Icon from "./Icon";
import Link from "./Link";
import { send } from "./request";

interface Signal {
  id: number;
  kind: "join" | "offer" | "answer" | "ice" | "leave";
  payload: unknown;
}

const POLL_MS = 1500;

/**
 * A two-person WebRTC call. Signals pass through our own API by polling:
 * whoever joined first makes the offer when the other side's "join" arrives.
 */
export default function VideoCall({
  appointmentId,
  peerName,
  iceServers,
  locale,
  backHref,
}: {
  appointmentId: string;
  peerName: string;
  iceServers: IceServer[];
  locale: Locale;
  backHref: string;
}) {
  const t = translator(locale);
  const router = useRouter();
  const url = `/api/appointments/${appointmentId}/call`;

  const [joined, setJoined] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [state, setState] = useState<"waiting" | "connected" | "left">("waiting");
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);
  const [problem, setProblem] = useState("");
  /** Why the server takes no signals at the moment, until it does again. */
  const [refused, setRefused] = useState("");
  /** The server will not take this call any more; what to tell the person. */
  const [ended, setEnded] = useState("");

  const local = useRef<HTMLVideoElement>(null);
  const remote = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const peer = useRef<RTCPeerConnection | null>(null);
  const waitingIce = useRef<RTCIceCandidateInit[]>([]);
  const outbox = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<number | undefined>(undefined);
  const live = useRef(false);
  /** The page was left: what was still being waited for must not start the call. */
  const gone = useRef(false);
  const [joining, setJoining] = useState(false);

  /** One at a time, so a candidate never overtakes the offer it belongs to. */
  function signal(kind: Signal["kind"], payload: unknown = {}) {
    outbox.current = outbox.current.then(() => send(url, { kind, payload }));
  }

  function hangUp() {
    peer.current?.close();
    peer.current = null;
    waitingIce.current = [];
    if (remote.current) remote.current.srcObject = null;
  }

  function connect(): RTCPeerConnection {
    hangUp();
    const connection = new RTCPeerConnection({ iceServers });
    stream.current
      ?.getTracks()
      .forEach((track) => connection.addTrack(track, stream.current!));
    // An audio-only side must still be able to receive the other one's video.
    if (!stream.current?.getVideoTracks().length) {
      connection.addTransceiver("video", { direction: "recvonly" });
    }
    connection.onicecandidate = (event) => {
      if (event.candidate) signal("ice", event.candidate.toJSON());
    };
    connection.ontrack = (event) => {
      if (remote.current) remote.current.srcObject = event.streams[0] ?? null;
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === "connected") {
        setProblem("");
        setState("connected");
      } else if (connection.connectionState === "failed") {
        setProblem(t("callFailed"));
        setState("waiting");
      }
    };
    peer.current = connection;
    return connection;
  }

  async function addWaiting(connection: RTCPeerConnection) {
    for (const candidate of waitingIce.current.splice(0)) {
      await connection.addIceCandidate(candidate).catch(() => {});
    }
  }

  async function handle(entry: Signal) {
    if (entry.kind === "join") {
      const connection = connect();
      const offer = await connection.createOffer();
      signal("offer", offer);
      await connection.setLocalDescription(offer);
    } else if (entry.kind === "offer") {
      const early = waitingIce.current.splice(0);
      const connection = connect();
      waitingIce.current = early;
      await connection.setRemoteDescription(entry.payload as RTCSessionDescriptionInit);
      const answer = await connection.createAnswer();
      signal("answer", answer);
      await connection.setLocalDescription(answer);
      await addWaiting(connection);
    } else if (entry.kind === "answer" && peer.current) {
      await peer.current.setRemoteDescription(entry.payload as RTCSessionDescriptionInit);
      await addWaiting(peer.current);
    } else if (entry.kind === "ice") {
      const candidate = entry.payload as RTCIceCandidateInit;
      if (peer.current?.remoteDescription) {
        await peer.current.addIceCandidate(candidate).catch(() => {});
      } else waitingIce.current.push(candidate);
    } else if (entry.kind === "leave") {
      hangUp();
      setState("left");
    }
  }

  async function poll(after: number) {
    if (!live.current) return;
    const result = await send<{ signals: Signal[] }>(
      `${url}?after=${after}`,
      undefined,
      "GET",
    );
    if (!live.current) return;
    let last = after;
    if (result.ok) {
      setRefused("");
      for (const entry of result.data.signals) {
        last = entry.id;
        await handle(entry).catch(() => setProblem(errorText(locale, "server_error")));
      }
    } else if (FINAL.has(result.code)) {
      endCall(result.code);
      return;
    } else if (result.code !== "server_error") {
      // Without an answer there is nothing to tell: the next try may get one.
      setRefused(errorText(locale, result.code));
    }
    if (live.current) timer.current = window.setTimeout(() => poll(last), POLL_MS);
  }

  /** Turns the camera and the microphone off, also before the call has begun. */
  function release() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }

  /** The visit is over for the server: let go of the camera and the line, then say so. */
  function endCall(code: string) {
    release();
    live.current = false;
    window.clearTimeout(timer.current);
    hangUp();
    setEnded(errorText(locale, code));
  }

  function stop() {
    release();
    if (!live.current) return;
    live.current = false;
    window.clearTimeout(timer.current);
    signal("leave");
    hangUp();
  }

  // Leaving the page ends this side of the call.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function join() {
    setJoining(true);
    await begin();
    setJoining(false);
  }

  async function begin() {
    setProblem("");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: !audioOnly,
      });
    } catch (error) {
      setProblem(mediaProblem(error, locale));
      return;
    }
    if (gone.current) return release();
    if (local.current) local.current.srcObject = stream.current;
    const result = await send<{ id: number }>(url, { kind: "join", payload: {} });
    if (gone.current) {
      // The other side was told of a join, so tell them that nobody is here.
      if (result.ok) signal("leave");
      return;
    }
    if (!result.ok) {
      release();
      setProblem(errorText(locale, result.code));
      return;
    }
    live.current = true;
    setMic(true);
    setCamera(true);
    setState("waiting");
    setJoined(true);
    void poll(result.data.id);
  }

  function toggle(kind: "audio" | "video", on: boolean) {
    stream.current
      ?.getTracks()
      .filter((track) => track.kind === kind)
      .forEach((track) => (track.enabled = on));
    if (kind === "audio") setMic(on);
    else setCamera(on);
  }

  if (ended) {
    return (
      <div className="stack">
        <p role="status">{ended}</p>
        <Link className="btn" href={backHref}>
          {t("navAppointments")}
        </Link>
      </div>
    );
  }

  return (
    <div className="stack">
      {(refused || problem) && (
        <p className="error" role="alert">
          {refused || problem}
        </p>
      )}
      <div className="call-screen">
        <video ref={remote} className="big" autoPlay playsInline />
        <video
          ref={local}
          className="local"
          autoPlay
          playsInline
          muted
          hidden={audioOnly}
        />
        <span className="stamp" role="status">
          {state === "connected" ? `${t("connected")}: ${peerName}` : peerName}
        </span>
        {state !== "connected" && (
          <p className="waiting">
            {!joined ? peerName : state === "left" ? t("peerLeft") : t("waitingFor")}
          </p>
        )}
      </div>
      {!joined ? (
        <>
          <label className="check">
            <input
              type="checkbox"
              checked={audioOnly}
              onChange={(event) => setAudioOnly(event.target.checked)}
            />
            <span>{t("audioOnly")}</span>
          </label>
          <button type="button" className="btn" onClick={join} disabled={joining}>
            <Icon name="video" />
            {t("joinCall")}
          </button>
        </>
      ) : (
        <div className="row toolbar">
          <button
            type="button"
            className={mic ? "circle-btn" : "circle-btn off"}
            aria-label={t("muteMic")}
            aria-pressed={!mic}
            onClick={() => toggle("audio", !mic)}
          >
            <Icon name="mic" />
          </button>
          {!audioOnly && (
            <button
              type="button"
              className={camera ? "circle-btn" : "circle-btn off"}
              aria-label={t("toggleCamera")}
              aria-pressed={!camera}
              onClick={() => toggle("video", !camera)}
            >
              <Icon name="video" />
            </button>
          )}
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              stop();
              router.push(backHref);
              router.refresh();
            }}
          >
            <Icon name="exit" />
            {t("leaveCall")}
          </button>
        </div>
      )}
    </div>
  );
}
