import { notFound, redirect } from "next/navigation";
import { isUuid } from "./doctors";
import { AppError } from "./errors";

/**
 * For pages: a record that is not there, or not theirs, is the 404 screen. A doctor
 * who is not verified goes to the screen that explains their status.
 */
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    if (error instanceof AppError && error.code === "doctor_not_approved") {
      redirect("/dashboard");
    }
    throw error;
  }
}

/** A text taken from the address: one value, or nothing when the name is repeated. */
export function queryText(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

/** An id taken from the address: kept only when it is one well-formed id. */
export function queryUuid(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && isUuid(value) ? value : undefined;
}
