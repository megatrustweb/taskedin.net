// A lost response must never turn a retry into a second live lead.
// Store only the random request reference in this tab. Never persist identity proof.
export function createTrialIntent(staffId: string, version: number) {
  const key = `taskedin.odoo.trial.${staffId}.${version}`;
  let pending: string | undefined;
  function read() {
    if (pending) return pending;
    try {
      const saved = window.sessionStorage.getItem(key);
      if (saved && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(saved))
        pending = saved;
    } catch {
      // Private browsing may deny storage. Keep the in-memory reference.
    }
    return pending;
  }
  return {
    reference() {
      const id = read() ?? crypto.randomUUID();
      pending = id;
      try {
        window.sessionStorage.setItem(key, id);
      } catch {
        // Still safe for retries while the dialog is mounted.
      }
      return id;
    },
    complete() {
      pending = undefined;
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // No persistent storage is available.
      }
    }
  };
}
