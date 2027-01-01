import { MAX_FILE_BYTES } from "../file-limits";
import { AppError } from "./errors";

const MAX_NAME = 120;

/** The content decides the type; the name and declared type are not trusted. */
function sniff(bytes: Buffer): string | null {
  if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])))
    return "image/png";
  return null;
}

/** An uploaded file, sent as base64: a PDF, JPG or PNG with a name that is safe to show. */
export function readUpload(input: { filename: string; data: string }) {
  const bytes = Buffer.from(input.data ?? "", "base64");
  const contentType = sniff(bytes);
  if (!contentType) throw new AppError("invalid_document");
  if (bytes.length > MAX_FILE_BYTES) throw new AppError("document_too_large", 413);
  // Vowel signs and the two joiners are part of how Urdu and Pashto are written.
  const name = (input.filename ?? "").replace(/[^\p{L}\p{M}\p{N}\u200c\u200d ._-]/gu, "");
  // By whole letters: half of one could not be put in a download's name.
  const filename = [...name].slice(0, MAX_NAME).join("") || "document";
  return { filename, contentType, bytes };
}
