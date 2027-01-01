import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { dataConfig } from "@/db/config";

const VERSION = "v1";
const BYTES_VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;

let derived: { secret: string; key: Buffer } | undefined;

function keyFrom(secret: string): Buffer {
  // Fixed salt: the key must be derivable on every process start.
  // scrypt costs about 35 ms, so it runs once per secret, not once per call.
  if (derived?.secret !== secret) {
    derived = { secret, key: scryptSync(secret, "healthflow-phone-v1", 32) };
  }
  return derived.key;
}

function secret(): string {
  const value = dataConfig().encryptionKey;
  if (!value || value.length < 32) {
    throw new Error("PHONE_ENCRYPTION_KEY must be set to at least 32 characters");
  }
  return value;
}

function seal(plain: Buffer) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret()), iv);
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  return { iv, tag: cipher.getAuthTag(), ciphertext };
}

function unseal(iv: Buffer, tag: Buffer, ciphertext: Buffer): Buffer {
  const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret()), iv, {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptString(plain: string): string {
  const { iv, tag, ciphertext } = seal(Buffer.from(plain, "utf8"));
  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

export function decryptString(payload: string): string {
  const [version, ivPart, tagPart, cipherPart] = payload.split(":");
  // An empty text has an empty cipher part.
  if (version !== VERSION || !ivPart || !tagPart || cipherPart === undefined) {
    throw new Error("Unsupported encrypted payload");
  }

  return unseal(
    Buffer.from(ivPart, "base64url"),
    Buffer.from(tagPart, "base64url"),
    Buffer.from(cipherPart, "base64url"),
  ).toString("utf8");
}

/** A file's content, sealed as bytes: as text it would take three quarters more room. */
export function encryptBytes(plain: Buffer): Buffer {
  const { iv, tag, ciphertext } = seal(plain);
  return Buffer.concat([Buffer.from([BYTES_VERSION]), iv, tag, ciphertext]);
}

export function decryptBytes(stored: Buffer): Buffer {
  if (stored[0] !== BYTES_VERSION) throw new Error("Unsupported encrypted payload");
  const tagAt = 1 + IV_BYTES;
  const textAt = tagAt + TAG_BYTES;
  return unseal(
    stored.subarray(1, tagAt),
    stored.subarray(tagAt, textAt),
    stored.subarray(textAt),
  );
}

/** The shape `encryptString` writes: also a pattern Postgres understands. */
export const SEALED = `^${VERSION}:[A-Za-z0-9_-]{16}:[A-Za-z0-9_-]{22}:`;
const sealedShape = new RegExp(SEALED);

/** Whether a stored text came from `encryptString`. */
export function isSealed(stored: string): boolean {
  return sealedShape.test(stored);
}

/**
 * Finds an account by e-mail or mobile without storing either in a readable form. The
 * encryption of a value differs every time; this is the same every time, and useless
 * without the key. It comes from the encryption key, so a new SESSION_SECRET signs
 * people out but never locks them out.
 */
export function contactIndex(contact: string): string {
  const key = createHmac("sha256", keyFrom(secret())).update("contact-index-v1").digest();
  return createHmac("sha256", key).update(contact, "utf8").digest("hex");
}

/** IPs are only ever stored as a keyed hash, for abuse investigation. */
export function hashWithSessionSecret(value: string): string {
  const configured = dataConfig().sessionSecret;
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is required in production");
  }
  const key = configured || "dev-only";
  return createHmac("sha256", key).update(value, "utf8").digest("hex");
}

export function fingerprint(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
