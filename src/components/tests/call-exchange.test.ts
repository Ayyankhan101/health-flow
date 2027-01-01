import { describe, expect, it } from "vitest";
import { Exchange, TRY_MS, type Signal } from "../call-exchange";

const signal = (kind: Signal["kind"], payload: object): Signal => ({
  id: 1,
  kind,
  payload,
});

/** One side sees the other's join and offers; the other side answers. */
function aCall(first = new Exchange("a"), second = new Exchange("b")) {
  expect(first.read(signal("join", { from: "b" }))).toBe("make offer");
  first.offer();
  const offer = first.address;
  expect(second.read(signal("offer", offer))).toBe("make answer");
  const answer = second.address;
  expect(first.read(signal("answer", answer))).toBe("take answer");
  return { first, second, offer, answer };
}

describe("who is talking to whom in a call", () => {
  it("lets one side offer and the other answer", () => {
    const { first, second, offer, answer } = aCall();
    expect(offer).toMatchObject({ from: "a", to: "b" });
    expect(answer).toMatchObject({ from: "b", to: "a", round: offer.round });
    expect([first.offers, second.offers]).toEqual([true, false]);
    expect(first.read(signal("ice", answer))).toBe("take candidate");
    expect(second.read(signal("ice", offer))).toBe("take candidate");
  });

  it("drops what belongs to an attempt that is over", () => {
    const { first, second, offer, answer } = aCall();
    first.offer();
    expect(first.read(signal("answer", answer))).toBe("nothing");
    expect(first.read(signal("ice", answer))).toBe("nothing");
    expect(second.read(signal("offer", first.address))).toBe("make answer");
    expect(second.read(signal("ice", offer))).toBe("nothing");
    expect(first.read(signal("answer", second.address))).toBe("take answer");
  });

  it("takes a signal that was sent twice only once", () => {
    const { first, second, offer, answer } = aCall();
    expect(second.read(signal("offer", offer))).toBe("nothing");
    expect(first.read(signal("answer", answer))).toBe("nothing");
  });

  it("stays with the first page of a person who has two open", () => {
    const { first, second } = aCall();
    const secondPage = new Exchange("a2");
    secondPage.read(signal("join", { from: "b" }));
    secondPage.offer();
    expect(second.read(signal("offer", secondPage.address))).toBe("nothing");
    // A page that closes does not end the call of the other one.
    expect(second.read(signal("leave", { from: "a2" }))).toBe("nothing");
    // An offer for one page is not for the other.
    expect(secondPage.read(signal("offer", first.address))).toBe("nothing");
  });

  it("goes with the page that joined last, as after a reload", () => {
    const { first, second } = aCall();
    expect(second.read(signal("join", { from: "a2" }))).toBe("make offer");
    second.offer();
    expect(second.address.to).toBe("a2");
    first.offer();
    expect(second.read(signal("offer", first.address))).toBe("nothing");
  });

  it("settles on one offer when both sides try again at the same moment", () => {
    const { first, second } = aCall();
    first.restart();
    second.restart();
    expect(first.read(signal("join", { from: "b" }))).toBe("make offer");
    expect(second.read(signal("join", { from: "a" }))).toBe("make offer");
    first.offer();
    second.offer();
    const offers = [first.address, second.address];
    expect([
      first.read(signal("offer", offers[1]!)),
      second.read(signal("offer", offers[0]!)),
    ]).toEqual(["make answer", "nothing"]);
    expect(second.read(signal("answer", first.address))).toBe("take answer");
    // The candidates of the offer that lost are not for the one that won.
    expect(second.read(signal("ice", offers[0]!))).toBe("nothing");
  });

  it("waits for a new join once the other side has left", () => {
    const { first, offer } = aCall();
    expect(first.read(signal("leave", { from: "b" }))).toBe("left");
    expect(first.offers).toBe(false);
    expect(first.read(signal("ice", { ...offer, from: "b", to: "a" }))).toBe("nothing");
    expect(first.read(signal("join", { from: "b" }))).toBe("make offer");
  });

  it("leaves alone an offer that the other side's leaving overtook", () => {
    const { first, second } = aCall();
    first.offer();
    expect(second.read(signal("leave", { from: "a" }))).toBe("left");
    expect(second.read(signal("offer", first.address))).toBe("nothing");
    expect(second.read(signal("join", { from: "a" }))).toBe("make offer");
  });

  it("gives up after a number of tries, and starts afresh after a good line", () => {
    const { first } = aCall();
    for (let tried = 1; tried < TRY_MS.length; tried += 1) {
      expect(first.offer()).toBe(TRY_MS[tried]);
    }
    expect(first.offer()).toBeNull();
    first.fresh();
    expect(first.offer()).toBe(TRY_MS[0]);
  });

  it("starts again when an answer comes after it gave up, as from a phone that was away", () => {
    const { first, second } = aCall();
    while (first.offer() !== null);
    expect(first.gaveUp).toBe(true);
    expect(second.read(signal("offer", first.address))).toBe("make answer");
    expect(first.read(signal("answer", second.address))).toBe("make offer");
    expect(first.gaveUp).toBe(false);
    expect(first.offer()).toBe(TRY_MS[0]);
  });

  it("has not given up any more once the other side makes the offers", () => {
    const first = new Exchange("a");
    first.read(signal("join", { from: "b" }));
    while (first.offer() !== null);
    const offer = { from: "b", to: "a", round: "b.1" };
    expect(first.read(signal("offer", offer))).toBe("make answer");
    expect(first.gaveUp).toBe(false);
  });

  it("does not fall over a signal without an address", () => {
    const { first } = aCall();
    for (const kind of ["join", "offer", "answer", "ice", "leave"] as const) {
      expect(first.read(signal(kind, {}))).toBe("nothing");
    }
    expect(first.read({ id: 1, kind: "offer", payload: null })).toBe("nothing");
  });
});
