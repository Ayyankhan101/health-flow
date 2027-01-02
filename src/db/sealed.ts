import { customType } from "drizzle-orm/pg-core";
import {
  decryptBytes,
  decryptString,
  encryptBytes,
  encryptString,
  isSealed,
} from "@/lib/crypto";

/**
 * Encryption keeps the length of a text, and a gender or a red flag rule can be told by
 * its length alone, so short values are filled up. No text in Postgres can hold a NUL.
 */
const FILLED = 32;
const seal = (plain: string) => encryptString(plain.padEnd(FILLED, "\0"));

const open = (stored: string) =>
  isSealed(stored) ? decryptString(stored).replace(/\0+$/, "") : stored;

/**
 * Text encrypted before it is stored and opened when it is read. A value stored before
 * sealing existed reads as it is, until `npm run db:seal` has been run. The database
 * cannot compare, search or sort such a column: find a contact with `contactIndex`.
 */
export const sealedText = customType<{ data: string; driverData: string }>({
  dataType: () => "text",
  toDriver: seal,
  fromDriver: open,
});

/**
 * Text that is sealed for some rows only, so whoever writes it decides. Doctors' names
 * are public and searched by the database; patients' names are sealed.
 */
export const openedText = customType<{ data: string; driverData: string }>({
  dataType: () => "text",
  fromDriver: open,
});

/** The content of a file, encrypted. */
export const sealedBytes = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: encryptBytes,
  fromDriver: decryptBytes,
});

/** An object kept in a jsonb column as one encrypted JSON string. */
export const sealedJson = customType<{
  data: Record<string, unknown>;
  driverData: unknown;
}>({
  dataType: () => "jsonb",
  toDriver: (value) => JSON.stringify(encryptString(JSON.stringify(value))),
  fromDriver: (stored) =>
    (typeof stored === "string" ? JSON.parse(open(stored)) : stored) as Record<
      string,
      unknown
    >,
});
