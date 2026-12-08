export function isNextPrerenderControlSignal(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const digest = "digest" in error ? error.digest : undefined;
  if (digest === "HANGING_PROMISE_REJECTION" || digest === "DYNAMIC_SERVER_USAGE") return true;
  return error instanceof Error && /During prerendering, `(?:headers|cookies)\(\)` rejects/.test(error.message);
}