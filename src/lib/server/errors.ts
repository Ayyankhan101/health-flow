/** An expected refusal. `code` is what the screen translates; it never carries patient data. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number = 400,
  ) {
    super(code);
    this.name = "AppError";
  }
}

/** The Postgres unique-violation constraint name, if that is what failed. */
export function uniqueViolation(error: unknown): string | null {
  const cause = (error as { cause?: unknown } | null)?.cause ?? error;
  const pg = cause as { code?: string; constraint?: string } | null;
  return pg?.code === "23505" ? (pg.constraint ?? "unknown") : null;
}
