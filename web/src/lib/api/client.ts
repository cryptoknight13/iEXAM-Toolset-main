/** Base fetch wrapper. Throws on non-2xx responses with a structured error. */
export class ApiError extends Error {
  constructor(public status: number, public body: unknown, message?: string) {
    super(message ?? `API error ${status}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  // Only send Content-Type when we actually have a body — bodyless GET/DELETE
  // shouldn't advertise a JSON payload.
  const hasBody = init?.body !== undefined && init.body !== null;
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      // Non-JSON response (HTML error page, truncated body) — surface as ApiError
      // with the raw text so callers can inspect it instead of catching SyntaxError.
      throw new ApiError(res.status, text, `Non-JSON response (${res.status})`);
    }
  }

  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}
