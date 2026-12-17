import { Capacitor } from "@capacitor/core";

export const BIO_FLAG = "officials_bio_lock";
export const UNLOCKED = "officials_unlocked";
export const HIDDEN_AT = "officials_hidden_at";

export function isNative(): boolean {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
}
export function nativePlatform(): "android" | "ios" | "web" {
  try { return Capacitor.getPlatform() as "android" | "ios" | "web"; } catch { return "web"; }
}
export function biometricEnabled(): boolean {
  try { return localStorage.getItem(BIO_FLAG) === "1"; } catch { return false; }
}
export async function biometricAvailable(): Promise<boolean> {
  const { NativeBiometric } = await import("@capgo/capacitor-native-biometric");
  return (await NativeBiometric.isAvailable({ useFallback: true })).isAvailable;
}
/** True only if the person passed fingerprint, face or screen-lock check. */
export async function biometricVerify(reason: string): Promise<boolean> {
  try {
    const { NativeBiometric } = await import("@capgo/capacitor-native-biometric");
    await NativeBiometric.verifyIdentity({ reason, title: "Officials", useFallback: true, maxAttempts: 3 });
    return true;
  } catch { return false; }
}
