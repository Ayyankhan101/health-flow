import { describe, expect, it } from "vitest";
import { AppError } from "../errors";
import { orNotFound, queryUuid } from "../page";

describe("an id taken from the address", () => {
  it("is passed on only when it is a single, well-formed id", () => {
    const id = "4f8be306-eabe-4a7a-82d5-496bcdc53c2a";
    expect(queryUuid(id)).toBe(id);
    expect(queryUuid(undefined)).toBeUndefined();
    expect(queryUuid("not-a-uuid")).toBeUndefined();
    expect(queryUuid("../../x?y=1")).toBeUndefined();
    expect(queryUuid([id, id])).toBeUndefined();
  });
});

describe("a page an unverified doctor may not open", () => {
  it("sends them to the screen that explains their status", async () => {
    await expect(
      orNotFound(Promise.reject(new AppError("doctor_not_approved", 403))),
    ).rejects.toMatchObject({ digest: expect.stringContaining(";/appointments;") });
  });
});
