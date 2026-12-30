/** Less than a tenth of a second of nothing, as a WAV file. */
const SILENCE =
  "data:audio/wav;base64,UklGRoACAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVwCAACA" +
  "gICA".repeat(201);

/** Not every browser has it; TypeScript does not know it yet. */
type WithSession = { audioSession?: { type: string } };

type Sound = Pick<HTMLAudioElement, "src" | "play" | "pause">;

const FAILED = "read_aloud_failed";

/** Plays one question at a time. Whatever comes next silences it, loading or playing. */
export class QuestionPlayer {
  private sound?: Sound;
  private prepared = false;
  private turn = 0;
  private clip = "";

  constructor(private readonly makeSound: () => Sound = () => new Audio()) {}

  /**
   * To be called inside a tap. A phone lets a page play sound later, when a new
   * question arrives, only from an element that already played inside one.
   */
  prepare() {
    if (this.prepared) return;
    void this.start(SILENCE);
  }

  /** Why the question could not be heard, or null. Also null when something else came first. */
  async play(address: string): Promise<string | null> {
    this.stop();
    const turn = this.turn;
    let clip: Blob;
    try {
      const response = await fetch(address);
      if (!response.ok) {
        const { error } = (await response.json().catch(() => ({}))) as { error?: string };
        return turn === this.turn ? (error ?? FAILED) : null;
      }
      clip = await response.blob();
    } catch {
      return turn === this.turn ? FAILED : null;
    }
    if (turn !== this.turn) return null;

    URL.revokeObjectURL(this.clip);
    this.clip = URL.createObjectURL(clip);
    this.session("playback");
    const started = await this.start(this.clip);
    return started || turn !== this.turn ? null : FAILED;
  }

  stop() {
    this.turn += 1;
    this.sound?.pause();
  }

  /** Before recording. An iPhone would otherwise refuse the microphone, or play quietly later. */
  giveWay() {
    this.stop();
    this.session("play-and-record");
  }

  /** The page is closing: other pages use sound too. */
  leave() {
    this.stop();
    this.session("auto");
  }

  private async start(address: string): Promise<boolean> {
    const sound = (this.sound ??= this.makeSound());
    this.prepared = true;
    sound.src = address;
    try {
      await sound.play();
      return true;
    } catch (error) {
      // Cut short by a pause or by the next sound: it was allowed to play.
      const allowed = error instanceof DOMException && error.name === "AbortError";
      if (!allowed) this.prepared = false;
      return false;
    }
  }

  private session(type: string) {
    const { audioSession } = navigator as WithSession;
    if (audioSession) audioSession.type = type;
  }
}
