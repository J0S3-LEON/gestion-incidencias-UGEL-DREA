import { auth } from "./firebase";

/** fetch a /api con el ID token de Firebase adjunto. */
export async function api(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("content-type"))
    headers.set("content-type", "application/json");
  return fetch(`/api${path}`, { ...init, headers });
}
