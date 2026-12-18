import { notFound } from "next/navigation";
import { AppError } from "./errors";

/** For pages: a record that is not there, or not theirs, is the 404 screen. */
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}
