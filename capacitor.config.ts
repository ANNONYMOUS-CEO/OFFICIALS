import type { CapacitorConfig } from "@capacitor/cli";

// The phone apps open your live website inside the app. Set the real address first:
//   PowerShell:  $env:OFFICIALS_URL = "https://www.your-domain.com"; npx cap sync
const url = process.env.OFFICIALS_URL;
if (!url) throw new Error("Set OFFICIALS_URL to your live website address before running Capacitor.");
const host = new URL(url).host;

const config: CapacitorConfig = {
  appId: "com.uasetechstudio.officials",
  appName: "Officials",
  webDir: "native-shell",
  server: {
    url,
    androidScheme: "https",
    cleartext: false,
    allowNavigation: [host, `*.${host.replace(/^www\./, "")}`],
  },
  plugins: {
    SplashScreen: { launchAutoHide: true, launchShowDuration: 5000, launchFadeOutDuration: 300, backgroundColor: "#0f6b56", showSpinner: false },
    StatusBar: { style: "DARK", backgroundColor: "#0f6b56", overlaysWebView: false },
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
  android: { allowMixedContent: false },
  ios: { contentInset: "automatic" },
};

export default config;
