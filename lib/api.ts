export async function api(path: string, method = "GET", body?: unknown) {
  const token = localStorage.getItem("token");
  const res = await fetch(process.env.NEXT_PUBLIC_API_URL + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (res.status === 401) { try { localStorage.removeItem("token"); } catch { /* storage blocked */ } }
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Check what you typed and try again");
  return data;
}
