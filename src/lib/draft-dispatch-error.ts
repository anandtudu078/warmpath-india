export type DispatchRecoveryAction = "provider-send-failed";

export class DraftDispatchError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly recoveryAction?: DispatchRecoveryAction,
  ) {
    super(message);
    this.name = "DraftDispatchError";
  }
}

export function normalizeProviderDispatchError(error: unknown) {
  if (error instanceof DraftDispatchError && error.status < 500) {
    return error;
  }

  return new DraftDispatchError(
    "The email provider rejected or could not confirm this send. Check your Google connection or Sending Setup, and check Sent before retrying to avoid duplicates.",
    400,
    "provider-send-failed",
  );
}