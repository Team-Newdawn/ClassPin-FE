import type { SupabaseClient } from "@supabase/supabase-js";

/** 호출자가 204 외의 HTTP 상태(예: 청중 404·410)로 분기할 수 있게 상태를 함께 싣는다. */
export class RestError extends Error {
  readonly status: number;
  readonly detail: string;
  constructor(status: number, message: string, detail = "") {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export async function restRequest<T = void>(
  client: SupabaseClient,
  path: string,
  method = "GET",
  body?: unknown,
  expectedUserId?: string,
): Promise<T> {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  const session = data.session;
  const withdrawal = path === "/me" && method === "DELETE";
  if (withdrawal && (!expectedUserId || session?.user.id !== expectedUserId || session.user.is_anonymous || !session.access_token)) {
    throw new RestError(401, "Account session changed");
  }
  if (!session?.access_token) throw new Error("REST request requires an authenticated session.");
  if ((path.startsWith("/instructor/") || path === "/convert") && session.user.is_anonymous) {
    throw new Error("REST request requires an instructor session.");
  }
  if (path.startsWith("/participant/") && !session.user.is_anonymous) {
    throw new Error("REST request requires a participant session.");
  }
  const response = await fetch(`/api/rest${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await response.text();
  if (!response.ok || (withdrawal && response.status !== 204)) {
    let detail = text;
    try {
      const payload = JSON.parse(text);
      if (typeof payload.error === "string") detail = payload.error;
    } catch { /* Non-JSON upstream errors still retain their HTTP status. */ }
    throw new RestError(response.status, `REST ${response.status}: ${detail || response.statusText}`, detail);
  }
  return text ? JSON.parse(text) as T : undefined as T;
}
