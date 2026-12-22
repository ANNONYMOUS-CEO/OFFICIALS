import { api } from "./api";
import { nativePlatform } from "./native";

let started = false;

/** Asks for permission once, then sends this device's push token to the server. */
export async function registerPush() {
  if (started) return;
  started = true;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  await PushNotifications.addListener("registration", async (t) => {
    try {
      await api("/devices", "POST", { token: t.value, platform: nativePlatform() });
      localStorage.setItem("officials_push_token", t.value);
    } catch { /* will retry on the next launch */ }
  });
  await PushNotifications.addListener("registrationError", (e) => console.warn("Push registration failed", e));
  await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
    const link = a.notification?.data?.link;
    if (typeof link === "string" && link.startsWith("/") && !link.startsWith("//")) location.href = link;
  });
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await PushNotifications.requestPermissions();
  if (perm.receive === "granted") await PushNotifications.register();
}
