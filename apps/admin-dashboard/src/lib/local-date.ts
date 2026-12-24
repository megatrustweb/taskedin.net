// A native datetime-local field holds a wall clock reading, not a UTC instant.
export function localScheduleInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function localInputInstant(value: string) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const iso = date.toISOString();
  // Reject wall times inside a daylight-saving gap instead of silently shifting them.
  return localScheduleInput(iso) === value ? iso : null;
}
