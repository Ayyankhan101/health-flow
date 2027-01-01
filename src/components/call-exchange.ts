/** One entry of a call's signals, as the server passes it on. */
export interface Signal {
  id: number;
  kind: "join" | "offer" | "answer" | "ice" | "leave";
  payload: unknown;
}

/** What every offer, answer and candidate carries beside its content. */
export interface Address {
  /** The open page it comes from, and the one it is for. */
  from: string;
  to: string;
  /** The attempt it belongs to: an offer opens one, everything else repeats it. */
  round: string;
}

type Step =
  "make offer" | "make answer" | "take answer" | "take candidate" | "left" | "nothing";

/** How long each offer may take to become a call, before the next one or the end. */
export const TRY_MS = [20_000, 20_000, 30_000, 30_000, 60_000];

/**
 * Who of the two makes the offers, and which signals still count. The side that sees
 * the other's "join" makes the offer, and only that side makes the next one when the
 * line drops. Signals of an older attempt, or of a second page that the same person
 * has open, are left alone.
 */
export class Exchange {
  /** This side made the last offer, so it is the one to make the next. */
  offers = false;
  /** This side made the offers and ran out of tries. */
  gaveUp = false;
  private other = "";
  /** The page that left last: what it sent just before can still arrive after that. */
  private left = "";
  private round = "";
  private answered = false;
  private made = 0;
  private tries = 0;

  constructor(private readonly tab: string) {}

  /** To be put on whatever is sent for the current attempt. */
  get address(): Address {
    return { from: this.tab, to: this.other, round: this.round };
  }

  /** What a signal from the other side asks of this one. */
  read({ kind, payload }: Signal): Step {
    const { from, to, round } = (payload ?? {}) as Partial<Address>;
    if (!from) return "nothing";

    if (kind === "join") {
      this.restart();
      this.left = "";
      this.other = from;
      return "make offer";
    }
    if (this.other && from !== this.other) return "nothing";
    if (kind === "leave") {
      this.restart();
      this.left = from;
      return "left";
    }
    if (to !== this.tab || !round || from === this.left) return "nothing";

    if (kind === "offer") {
      // Both sides made one at the same moment: each must settle on the same one.
      const oursWins = this.offers && this.tab > from;
      if (oursWins || round === this.round) return "nothing";
      this.fresh();
      this.offers = false;
      this.other = from;
      this.round = round;
      return "make answer";
    }
    if (round !== this.round) return "nothing";
    if (kind === "ice") return "take candidate";
    if (!this.offers || this.answered) return "nothing";
    if (this.gaveUp) {
      // The other side was away and is back. The line of this answer is closed by now.
      this.fresh();
      return "make offer";
    }
    this.answered = true;
    return "take answer";
  }

  /** Opens a new attempt and says how long to wait for it; null: tried often enough. */
  offer(): number | null {
    const wait = TRY_MS[this.tries];
    if (wait === undefined) {
      this.gaveUp = true;
      return null;
    }
    this.tries += 1;
    this.made += 1;
    this.round = `${this.tab}.${this.made}`;
    this.answered = false;
    this.offers = true;
    return wait;
  }

  /** The line is good, or the internet is back: count the tries from the beginning. */
  fresh(): void {
    this.tries = 0;
    this.gaveUp = false;
  }

  /** Forgets the other side, until it joins or makes an offer. */
  restart(): void {
    this.offers = false;
    this.other = "";
    this.round = "";
    this.fresh();
  }
}
