import { inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { dataMode } from "@/db/config";
import { userAccount } from "@/db/schema";

const numbered = (role: string, last: number, digits: number) =>
  Array.from(
    { length: last },
    (_, index) => `${role}${String(index + 1).padStart(digits, "0")}`,
  );

/**
 * The accounts of `scripts/demo-flood.ts` and `scripts/demo-records.ts` that have a
 * picture. A computer made the pictures: they are not photographs of anyone.
 */
export const DEMO_PEOPLE = [
  ...numbered("doctor", 20, 2),
  ...numbered("patient", 100, 3),
  ...["en", "ur", "roman", "ps"].map((locale) => `record.${locale}`),
];
const ADDRESSES = new Map(
  DEMO_PEOPLE.map((name) => [`${name}@demo.example.test`, `/img/people/${name}.webp`]),
);

/** The picture of a fictional person of the demo data. Nobody else has one. */
export function demoPhoto(email: string | null): string | null {
  if (dataMode() !== "demo") return null;
  return ADDRESSES.get(email ?? "") ?? null;
}

/** The same for a list of people, by account id. The real data is not asked. */
export async function demoPhotos(userIds: string[]): Promise<Record<string, string>> {
  if (dataMode() !== "demo" || userIds.length === 0) return {};
  const rows = await db
    .select({ id: userAccount.id, email: userAccount.email })
    .from(userAccount)
    .where(inArray(userAccount.id, [...new Set(userIds)]));
  return Object.fromEntries(
    rows.flatMap(({ id, email }) => {
      const photo = demoPhoto(email);
      return photo ? [[id, photo]] : [];
    }),
  );
}
