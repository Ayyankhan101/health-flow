"use client";

export type Result<T> = { ok: true; data: T } | { ok: false; code: string };

/** One JSON call to our own API; a failed one comes back as a code to explain. */
export async function send<T = unknown>(
  url: string,
  body?: unknown,
  method: "GET" | "POST" | "PUT" | "DELETE" = "POST",
  signal?: AbortSignal,
): Promise<Result<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) return { ok: false, code: data.error ?? "server_error" };
    return { ok: true, data };
  } catch {
    return { ok: false, code: "server_error" };
  }
}

export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
