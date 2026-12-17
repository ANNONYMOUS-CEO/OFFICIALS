import { api } from "./api";
import { clearSpaceState } from "./spaces";

export async function logout() {
  try {
    const push = localStorage.getItem("officials_push_token");
    if (push) await api("/devices/remove", "POST", { token: push });
  } catch { /* the phone may be offline, still log out */ }
  clearSpaceState();
  try {
    ["token", "officials_bio_lock", "officials_push_token"].forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("officials_unlocked");
  } catch { /* storage blocked */ }
  location.href = "/";
}
