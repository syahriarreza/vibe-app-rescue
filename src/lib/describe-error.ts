/** Turns an API error body into one line for a form, e.g. "password: Use at least 12 characters". */
export function describeError(data: { error?: string; fields?: Record<string, string> }) {
  if (data.fields) {
    return Object.entries(data.fields)
      .map(([field, message]) => `${field}: ${message}`)
      .join(". ");
  }
  return data.error ?? "Something went wrong";
}
