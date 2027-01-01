"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import type { IceServer } from "@/packages/relay";
import { FINAL, mediaProblem } from "./call-end";
import { Exchange, type Signal } from "./call-exchange";
import Icon from "./Icon";
import Link from "./Link";
import { send } from "./request";

/** What the server answers to a "join". */
interface Joined {
  id: number;
  iceServers: IceServer[];
}

const POLL_MS = 1500;
/** A line that falls silent often comes back by itself within this time. */
const SILENT_MS = 5_000;
/** How long the side that makes no offers waits for one, or for its answer to work. */
const GIVE_UP_MS = 60_000;
/** A weak line can swallow a request: without an answer by then it is made again. */
const ANSWER_MS = 10_000;

/** One request of a call under way: a GET, or a POST when there is something to say. */
async function ask<T>(url: string, body?: unknown) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), ANSWER_MS);
  const result = await send<T>(url, body, body === undefined ? "GET" : "POST", {
    signal: controller.signal,
  });
  window.clearTimeout(timeout);
  return result;
}

/**
 * A two-person WebRTC call. Signals pass through our own API by polling; Exchange
 * decides which of them count and which side makes the offers. A line that drops is
 * made anew, with the same camera, until that has failed too often.
 */
export default function VideoCall({
  appointmentId,
  peerName,
  locale,
  backHref,
}: {
  appointmentId: string;
  peerName: string;
  locale: Locale;
  backHref: string;
}) {
  const t = translator(locale);
  const router = useRouter();
  const url = `/api/appointments/${appointmentId}/call`;

  const [joined, setJoined] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [state, setState] = useState<
    "waiting" | "connected" | "again" | "failed" | "left"
  >("waiting");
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
  const exchange = useRef(new Exchange(""));
  const servers = useRef<IceServer[]>([]);
  const outbox = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<number | undefined>(undefined);
  /** Runs while the line is not good yet, or not any more. */
  const patience = useRef<number | undefined>(undefined);
  const live = useRef(false);
  /** The server could not be reached when it was last asked. */
  const cutOff = useRef(false);
  /** The page was left: what was still being waited for must not start the call. */
  const gone = useRef(false);
  const [joining, setJoining] = useState(false);

  /**
   * One at a time, so a candidate never overtakes the offer it belongs to. What the
   * network loses is sent again for as long as it is still `wanted`.
   */
  function signal(kind: Signal["kind"], payload: unknown, wanted?: () => boolean) {
    async function post(): Promise<void> {
      if (wanted && !wanted()) return;
      const result = await ask(url, { kind, payload });
      if (result.ok || !wanted?.()) return;
      if (result.code !== "server_error") {
        setRefused(errorText(locale, result.code));
        return;
      }
      await new Promise((done) => window.setTimeout(done, POLL_MS));
      return post();
    }
    outbox.current = outbox.current.then(post);
  }

  /** Tells the other side at once, also while the browser is closing this page. */
  function leave() {
    const payload = exchange.current.address;
    void send(url, { kind: "leave", payload }, "POST", { keepalive: true });
  }

  function wait(ms: number, then: () => void) {
    window.clearTimeout(patience.current);
    patience.current = window.setTimeout(then, ms);
  }

  function hangUp() {
    window.clearTimeout(patience.current);
    peer.current?.close();
    peer.current = null;
    if (remote.current) remote.current.srcObject = null;
  }

  function fail() {
    hangUp();
    setState("failed");
  }

  /** The line is gone. The side that made the last offer makes the next one. */
  function dropped() {
    setState("again");
    if (exchange.current.offers) void offer().catch(fail);
    else wait(GIVE_UP_MS, fail);
  }

  /** A new line for the current attempt, and the way to send what belongs to it. */
  function connect() {
    hangUp();
    const connection = new RTCPeerConnection({ iceServers: servers.current });
    const current = () => connection === peer.current;
    const { address } = exchange.current;
    const tell = (kind: Signal["kind"], content: object) =>
      signal(kind, { ...address, ...content }, current);
    stream.current
      ?.getTracks()
      .forEach((track) => connection.addTrack(track, stream.current!));
    // An audio-only side must still be able to receive the other one's video.
    if (!stream.current?.getVideoTracks().length) {
      connection.addTransceiver("video", { direction: "recvonly" });
    }
    connection.onicecandidate = (event) => {
      if (event.candidate) tell("ice", { candidate: event.candidate.toJSON() });
    };
    connection.ontrack = (event) => {
      if (remote.current && current()) {
        remote.current.srcObject = event.streams[0] ?? null;
      }
    };
    connection.onconnectionstatechange = () => {
      if (!current()) return;
      if (connection.connectionState === "connected") {
        window.clearTimeout(patience.current);
        exchange.current.fresh();
        setProblem("");
        setState("connected");
      } else if (connection.connectionState === "failed") {
        dropped();
      } else if (connection.connectionState === "disconnected") {
        wait(SILENT_MS, dropped);
      }
    };
    peer.current = connection;
    return { connection, tell };
  }

  // A step of an offer or an answer that fails needs no message of its own: the line
  // does not come up, so the waiting ends in the next try or in "failed".
  async function offer() {
    const patienceMs = exchange.current.offer();
    if (patienceMs === null) return fail();
    const { connection, tell } = connect();
    wait(patienceMs, dropped);
    try {
      const description = await connection.createOffer();
      tell("offer", { description });
      await connection.setLocalDescription(description);
    } catch {}
  }

  async function answer(theirs: RTCSessionDescriptionInit) {
    const { connection, tell } = connect();
    wait(GIVE_UP_MS, fail);
    try {
      await connection.setRemoteDescription(theirs);
      const description = await connection.createAnswer();
      tell("answer", { description });
      await connection.setLocalDescription(description);
    } catch {}
  }

  async function handle(entry: Signal) {
    const step = exchange.current.read(entry);
    const { description, candidate } = (entry.payload ?? {}) as {
      description: RTCSessionDescriptionInit;
      candidate: RTCIceCandidateInit;
    };
    if (step === "make offer") {
      setState("waiting");
      await offer();
    } else if (step === "make answer") {
      setState((now) => (now === "waiting" ? now : "again"));
      await answer(description);
    } else if (step === "take answer") {
      await peer.current?.setRemoteDescription(description).catch(() => {});
    } else if (step === "take candidate") {
      await peer.current?.addIceCandidate(candidate).catch(() => {});
    } else if (step === "left") {
      hangUp();
      setState("left");
    }
  }

  async function poll(after: number) {
    if (!live.current) return;
    const result = await ask<{ signals: Signal[] }>(`${url}?after=${after}`);
    if (!live.current) return;
    let last = after;
    if (result.ok) {
      setRefused("");
      for (const entry of result.data.signals) {
        last = entry.id;
        // A browser that refuses to make the line would otherwise end the polling.
        await handle(entry).catch(fail);
        if (!live.current) return;
      }
      if (cutOff.current && exchange.current.gaveUp) startAfresh();
      cutOff.current = false;
    } else if (FINAL.has(result.code)) {
      endCall(result.code);
      return;
    } else if (result.code !== "server_error") {
      setRefused(errorText(locale, result.code));
    } else {
      // Without an answer there is nothing to tell: the next try may get one.
      cutOff.current = true;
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
    gone.current = true;
    release();
    if (!live.current) return;
    live.current = false;
    window.clearTimeout(timer.current);
    leave();
    hangUp();
  }

  function startAfresh() {
    exchange.current.fresh();
    dropped();
  }

  // Leaving the page ends this side of the call, and so does closing it. When the
  // internet comes back, the next try need not wait for its turn.
  useEffect(() => {
    gone.current = false;
    const online = () => {
      if (!live.current || !exchange.current.offers) return;
      if (peer.current?.connectionState !== "connected") startAfresh();
    };
    const closing = () => {
      if (live.current) leave();
    };
    window.addEventListener("online", online);
    window.addEventListener("pagehide", closing);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("pagehide", closing);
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
    if (!("RTCPeerConnection" in window)) return setProblem(t("noCallsHere"));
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
    exchange.current = new Exchange(Math.random().toString(36).slice(2));
    const result = await enter();
    if (gone.current) return;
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

  /** Says that this page is here; the other side then makes an offer. */
  async function enter() {
    const result = await send<Joined>(url, {
      kind: "join",
      payload: exchange.current.address,
    });
    if (result.ok) servers.current = result.data.iceServers;
    // Left meanwhile: the other side was told of a join, so tell them nobody is here.
    if (result.ok && gone.current) leave();
    return result;
  }

  /** As if joining anew, with a new login for the relay and the same camera. */
  async function tryAgain() {
    exchange.current.restart();
    hangUp();
    setProblem("");
    setState("waiting");
    const result = await enter();
    if (result.ok || !live.current) return;
    setProblem(errorText(locale, result.code));
    setState("failed");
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

  const message = refused || problem || (state === "failed" ? t("callFailed") : "");
  const overlay = {
    waiting: "waitingFor",
    again: "connectingAgain",
    left: "peerLeft",
  } as const;

  return (
    <div className="stack">
      {message && (
        <p className="error" role="alert">
          {message}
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
            {!joined || state === "failed" ? peerName : t(overlay[state])}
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
          {state === "failed" && (
            <button type="button" className="btn" onClick={tryAgain}>
              {t("tryAgain")}
            </button>
          )}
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
