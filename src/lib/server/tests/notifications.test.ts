import { beforeEach, expect, it } from "vitest";
import { db } from "@/db/client";
import { resetDatabase } from "@/db/testing";
import { listNotifications, markNotificationsRead, notify } from "../notifications";
import { aPatient } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const unread = async (userId: string) =>
  (await listNotifications(userId)).filter((n) => !n.readAt).map((n) => n.id);

it("marks only the notices that were shown, and only the person's own", async () => {
  const [mine, other] = [await aPatient(), await aPatient()];
  for (const userId of [mine, mine, other]) {
    await db.transaction((tx) => notify(tx, { userId, kind: "appointment_cancelled" }));
  }
  const [shown, arrivedSince] = await unread(mine);
  const [theirs] = await unread(other);

  await markNotificationsRead(mine, [shown!, theirs!, "not-an-id"]);
  expect(await unread(mine)).toEqual([arrivedSince]);
  expect(await unread(other)).toEqual([theirs]);

  await markNotificationsRead(mine, []);
  expect(await unread(mine)).toEqual([arrivedSince]);
});
