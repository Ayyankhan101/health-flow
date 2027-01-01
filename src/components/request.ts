"use client";

export type Result<T> = { ok: true; data: T } | { ok: false; code: string };

/** One JSON call to our own API; a failed one comes back as a code to explain. */
export async function send<T = unknown>(
  url: string,
  body?: unknown,
  method: "GET" | "POST" | "PUT" | "DELETE" = "POST",
  options?: Pick<RequestInit, "signal" | "keepalive">,
): Promise<Result<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      ...options,
    });
    // Every route answers in JSON, so one that cannot be read broke off on the way.
    if (response.ok) return { ok: true, data: (await response.json()) as T };
    const refusal = (await response.json().catch(() => ({}))) as { error?: string };
    const code = refusal.error ?? "server_error";
    // A doctor who was suspended meanwhile still sees buttons that will all fail:
    // load the dashboard, which says why. A patient's page is about another doctor.
    if (code === "doctor_not_approved" && document.body.dataset.role === "doctor") {
      window.location.assign("/dashboard");
    }
    return { ok: false, code };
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
