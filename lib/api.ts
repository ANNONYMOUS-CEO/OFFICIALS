import { spaceOfPath, spaceTokens } from "./spaces";

export async function api(path: string, method = "GET", body?: unknown) {
  const token = localStorage.getItem("token");
  const space = spaceOfPath(path);
  const pinToken = space ? spaceTokens()[space] : undefined;
  const res = await fetch(process.env.NEXT_PUBLIC_API_URL + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(pinToken ? { "X-Space-Token": pinToken } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (res.status === 401) { try { localStorage.removeItem("token"); } catch { /* storage blocked */ } }
  if (res.status === 403 && space && typeof data.detail === "string" && /PIN/.test(data.detail) && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("officials:pin", { detail: { space, message: data.detail } }));
  }
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Check what you typed and try again");
  return data;
}
