import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuestionPlayer } from "../question-player";

/** An audio element that writes down what it was told to do. */
function aSound() {
  const heard: string[] = [];
  const sound = {
    src: "",
    refuses: false,
    play: vi.fn(async () => {
      if (sound.refuses) throw new DOMException("no tap yet", "NotAllowedError");
      heard.push(sound.src);
    }),
    pause: vi.fn(),
  };
  return { sound, heard };
}

/** Answers by hand, so a test decides which clip arrives first. */
const waiting = new Map<string, (response: Response) => void>();
const arrives = (address: string, status = 200, body: BodyInit = address) =>
  waiting.get(address)!(new Response(body, { status }));
const isSilence = (address: string) => address.startsWith("data:audio/wav");

function setup() {
  const { sound, heard } = aSound();
  const player = new QuestionPlayer(() => sound);
  return {
    player,
    sound,
    questions: () => heard.filter((src) => !isSilence(src)),
    heard,
  };
}

beforeEach(() => {
  let clips = 0;
  waiting.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn((address: string) => new Promise((resolve) => waiting.set(address, resolve))),
  );
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:${++clips}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the voice that reads the questions", () => {
  it("plays the clip, and lets go of the one before it", async () => {
    const { player, questions } = setup();
    const first = player.play("/one");
    arrives("/one");
    expect(await first).toBeNull();
    const second = player.play("/two");
    arrives("/two");
    await second;
    expect(questions()).toEqual(["blob:1", "blob:2"]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });

  // An iPhone lets a page play later only when it already played inside a tap.
  it("is prepared inside the first tap, before anything is waited for", () => {
    const { player, heard } = setup();
    player.prepare();
    expect(heard).toHaveLength(1);
    expect(isSilence(heard[0]!)).toBe(true);
    player.prepare();
    expect(heard).toHaveLength(1);
  });

  it("does not let a tap cut off a question", async () => {
    const { player, heard } = setup();
    const playing = player.play("/one");
    arrives("/one");
    await playing;
    player.prepare();
    expect(heard).toEqual(["blob:1"]);
  });

  it("is still prepared when the question comes before the silence has ended", async () => {
    const { player, sound, heard } = setup();
    let cutOff = (_: Error) => {};
    sound.play.mockImplementationOnce(() => new Promise((_, no) => (cutOff = no)));
    player.prepare();
    const playing = player.play("/one");
    arrives("/one");
    await playing;
    cutOff(new DOMException("another sound was set", "AbortError"));
    await Promise.resolve();
    player.prepare();
    expect(heard).toEqual(["blob:1"]);
  });

  it("is still prepared when the microphone cut the silence short", async () => {
    const { player, sound, heard } = setup();
    let cutOff = (_: Error) => {};
    sound.play.mockImplementationOnce(() => new Promise((_, no) => (cutOff = no)));
    player.prepare();
    player.giveWay();
    cutOff(new DOMException("interrupted by pause()", "AbortError"));
    await Promise.resolve();
    player.prepare();
    expect(heard).toEqual([]);
  });

  it("can still be prepared after the browser refused to play", async () => {
    const { player, sound, heard } = setup();
    sound.refuses = true;
    const playing = player.play("/one");
    arrives("/one");
    expect(await playing).toBe("read_aloud_failed");
    sound.refuses = false;
    player.prepare();
    expect(heard.map(isSilence)).toEqual([true]);
  });

  it("stays silent when the clip arrives after it was stopped", async () => {
    const { player, questions } = setup();
    const playing = player.play("/one");
    player.stop();
    arrives("/one");
    expect(await playing).toBeNull();
    expect(questions()).toEqual([]);
  });

  it("reads only the new question when the last one was still loading", async () => {
    const { player, questions } = setup();
    const last = player.play("/one");
    const next = player.play("/two");
    arrives("/two");
    await next;
    arrives("/one");
    expect(await last).toBeNull();
    expect(questions()).toEqual(["blob:1"]);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("says why a question could not be heard", async () => {
    const { player, questions } = setup();
    const refused = player.play("/one");
    arrives("/one", 429, JSON.stringify({ error: "rate_limited" }));
    expect(await refused).toBe("rate_limited");
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
    expect(await player.play("/two")).toBe("read_aloud_failed");
    expect(questions()).toEqual([]);
  });

  it("gives the phone's sound to the microphone, and takes it back to play", async () => {
    const audioSession = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession });
    const { player, sound } = setup();
    player.prepare();
    player.giveWay();
    expect(sound.pause).toHaveBeenCalled();
    expect(audioSession.type).toBe("play-and-record");
    const playing = player.play("/one");
    arrives("/one");
    await playing;
    expect(audioSession.type).toBe("playback");
    // The video call on another page needs the microphone too.
    player.leave();
    expect(audioSession.type).toBe("auto");
  });
});
