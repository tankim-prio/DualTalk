/** Error code for errorText. */
export const codeOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
