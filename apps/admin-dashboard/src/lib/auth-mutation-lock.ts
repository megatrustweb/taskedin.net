export const authMutationLockName = "taskedin.admin.auth.cookie-mutation";

export interface AuthMutationLockManager {
  request<T>(name: string, operation: () => Promise<T>): Promise<T>;
}

function browserLockManager(): AuthMutationLockManager | null {
  if (typeof navigator === "undefined" || !("locks" in navigator)) return null;
  return navigator.locks;
}

/** Serializes login/logout cookie writes across every tab for this Admin origin. */
export function runWithAuthMutationLock<T>(
  operation: () => Promise<T>,
  lockManager: AuthMutationLockManager | null = browserLockManager()
): Promise<T> {
  return lockManager ? lockManager.request(authMutationLockName, operation) : operation();
}
