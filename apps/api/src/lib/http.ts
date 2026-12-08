/** Standard error envelope used by every API route. */
export function errorBody(
  code: string,
  message: string,
): {
  ok: false;
  error: { code: string; message: string };
} {
  return { ok: false, error: { code, message } };
}

interface ValidationIssue {
  path: readonly (string | number)[];
  message: string;
}

/** Turn the first Zod issue into a compact, human-readable message. */
export function validationMessage(error: {
  issues: readonly ValidationIssue[];
}): string {
  const issue = error.issues[0];
  if (!issue) {
    return 'Invalid request body.';
  }
  const path = issue.path.join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}
