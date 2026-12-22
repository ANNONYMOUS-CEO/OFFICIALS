import "./globals.css";
import type { Metadata, Viewport } from "next";
import TopBar from "../components/TopBar";
import Footer from "../components/Footer";
import BottomNav from "../components/BottomNav";
import AppLock from "../components/AppLock";
import NativeInit from "../components/NativeInit";
import SwipeNav from "../components/SwipeNav";
import { NavTrack } from "../components/BackLink";
import SWRegister from "../components/SWRegister";
import PinPrompt from "../components/PinPrompt";
import CallLayer from "../components/CallLayer";
import QuickLoginPrompt from "../components/QuickLoginPrompt";
import DisplayLayer from "../components/DisplayLayer";
import { DISPLAY_BOOT } from "../lib/display";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  openGraph: { siteName: "Officials", type: "website", title: "Officials: find people, businesses and jobs", description: "Find trusted professionals, businesses and jobs near you." },
  title: { default: "Officials: find people, businesses and jobs", template: "%s | Officials" },
  description: "Find trusted professionals, businesses and jobs near you. Build your profile, CV and company in one app.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Officials" },
};
export const viewport: Viewport = { themeColor: "#0f6b56" };

// Runs before the page paints so the app never flashes its contents while locked.
const LOCK_GUARD = `(function(){try{var c=window.Capacitor;if(c&&c.isNativePlatform&&c.isNativePlatform()&&localStorage.getItem("officials_bio_lock")==="1"&&sessionStorage.getItem("officials_unlocked")!=="1"){document.documentElement.classList.add("locked")}}catch(e){}})();`;
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: LOCK_GUARD }} /><script dangerouslySetInnerHTML={{ __html: DISPLAY_BOOT }} /></head><body><TopBar /><main>{children}</main><Footer /><BottomNav /><AppLock /><PinPrompt /><CallLayer /><QuickLoginPrompt /><DisplayLayer /><NativeInit /><SwipeNav /><NavTrack /><SWRegister /></body></html>);
}
