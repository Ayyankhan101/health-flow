"use client";

import { MAX_FILE_BYTES } from "@/lib/file-limits";
import { fileToBase64, type Result } from "./request";

/** Enough to read small print on a page, and small enough for a slow connection. */
const LONGEST_SIDE = 2000;
const QUALITY = 0.85;

/** Photos leave the phone as JPEG, whatever they were. */
export const photoName = (name: string) => `${name.replace(/\.[^.]*$/, "")}.jpg`;

/**
 * Draws the photo anew. That turns it the right way up, makes it small enough, and leaves
 * out what the phone wrote into it, such as the place where it was taken. Throws for a
 * file that this browser cannot show: it is never sent as it is.
 */
async function redraw(photo: Blob): Promise<Blob> {
  const url = URL.createObjectURL(photo);
  try {
    const image = new Image();
    await new Promise((done, failed) => {
      image.onload = done;
      image.onerror = failed;
      image.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d")!;
    // A see-through picture would otherwise become black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((done, failed) =>
      canvas.toBlob((blob) => (blob ? done(blob) : failed()), "image/jpeg", QUALITY),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** What the server takes for a file that the patient chose, or why it cannot be sent. */
export async function readyToSend(
  file: File,
): Promise<Result<{ filename: string; data: string }>> {
  try {
    // By its content, as on the server: a photo named ".pdf" has to be drawn anew as well.
    const pdf = (await file.slice(0, 5).text()) === "%PDF-";
    if (pdf && file.size > MAX_FILE_BYTES)
      return { ok: false, code: "document_too_large" };
    const data = await fileToBase64(pdf ? file : await redraw(file));
    return { ok: true, data: { filename: pdf ? file.name : photoName(file.name), data } };
  } catch {
    // Also a file that was moved or deleted after it was chosen.
    return { ok: false, code: "invalid_document" };
  }
}

/** Hands a file over to the phone or computer, as a download does. */
export function download(content: Blob, name: string) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some phones fetch it only after the person has agreed to the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
