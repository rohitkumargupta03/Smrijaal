export function formatError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null) {
    const e = error as Record<string, unknown>;
    return (e.message as string) || (e.error_description as string) || (e.details as string) || JSON.stringify(error);
  }
  return String(error);
}
