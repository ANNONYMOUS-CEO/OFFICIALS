"use client";

/**
 * Marketing materials: Complimentary Cards (business cards) and
 * Flyers. Complimentary cards use the same CR80 card proportions as
 * ID cards (337.5px x 212.5px); flyers are A4-proportioned
 * (794x1123px) since they're meant to promote a specific vehicle in
 * more visual detail than a card allows.
 *
 * Same inline-style-object approach as every other Design Studio
 * template - html2canvas's DOM clone doesn't reliably resolve scoped
 * CSS classes during capture.
 */

import type { ColorScheme } from "./colorSchemes";

export interface ComplimentaryCardData {
  companyName: string;
  companyLogo: string | null;
  qrCode: string | null;
  personName?: string;
  personRole?: string;
  companyPhone?: string;
  companyEmail?: string;
  companyAddress?: string;
  companyCity?: string;
  companyState?: string;
}


export type { ColorScheme } from "./colorSchemes";
export { COLOR_SCHEMES } from "./colorSchemes";

const CARD_W = 337.5;
const CARD_H = 212.5;
const PAGE_W = 794;
const PAGE_H = 1123;

const fmtNaira = (n: number) => `NGN ${(n || 0).toLocaleString()}`;

const poweredByCard = (dark: boolean) => (
  <div className="dsfoot" style={{
    position: "absolute", bottom: 4, left: 0, right: 0, textAlign: "center",
    fontSize: 6, letterSpacing: "0.04em", color: dark ? "rgba(255,255,255,0.35)" : "#C4C4C4",
    fontFamily: "Arial, sans-serif",
  }}>
    Made with Officials
  </div>
);

const poweredByPage = (dark: boolean) => (
  <div className="dsfoot" style={{
    position: "absolute", bottom: 14, left: 0, right: 0, textAlign: "center",
    fontSize: 8, letterSpacing: "0.04em", color: dark ? "rgba(255,255,255,0.4)" : "#C4C4C4",
    fontFamily: "Arial, sans-serif",
  }}>
    Made with Officials
  </div>
);

// ── Complimentary Cards ──────────────────────────────────────────

export function ComplimentaryCardOrange({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  const text = colorScheme?.text || "rgba(255,255,255,0.85)";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: accent, fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.2)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, background: "linear-gradient(135deg, rgba(255,255,255,0.08), transparent)" }} />
      <div style={{ position: "absolute", left: 20, top: 20, display: "flex", alignItems: "center", gap: 8 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 26, height: 26, objectFit: "contain" }} />}
        <div style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 20, top: 90 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 8, color: text, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.06em" }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 20, bottom: 22, fontSize: 7.5, color: "#fff", lineHeight: 1.7 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
        {(data.companyCity || data.companyState) && <div>{[data.companyCity, data.companyState].filter(Boolean).join(", ")}</div>}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 44, height: 44, background: "#fff", padding: 3, borderRadius: 4 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(true)}
    </div>
  );
}

export function ComplimentaryCardOrangeBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: accent, fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.2)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, background: "linear-gradient(135deg, rgba(255,255,255,0.08), transparent)" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 50, height: 50, objectFit: "contain" }} />
          : <div style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 8, color: "rgba(255,255,255,0.85)", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700 }}>
          Buy &bull; Sell &bull; Trust
        </div>
        {(data.companyCity || data.companyState) && (
          <div style={{ fontSize: 7.5, color: "rgba(255,255,255,0.7)" }}>{[data.companyCity, data.companyState].filter(Boolean).join(", ")}</div>
        )}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 40, height: 40, background: "#fff", padding: 3, borderRadius: 4 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(true)}
    </div>
  );
}


export function ComplimentaryCardWhite({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8, border: "1px solid #E5E5E5" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 8, background: accent }} />
      <div style={{ position: "absolute", left: 26, top: 22, display: "flex", alignItems: "center", gap: 8 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 24, height: 24, objectFit: "contain" }} />}
        <div style={{ fontSize: 11, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 26, top: 92 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1A1A" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 8, color: accent, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 26, bottom: 22, fontSize: 7.5, color: "#737373", lineHeight: 1.7 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 42, height: 42, border: "1px solid #E5E5E5", borderRadius: 4, padding: 2 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardWhiteBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8, border: "1px solid #E5E5E5" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 8, background: accent }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, paddingLeft: 8 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 44, height: 44, objectFit: "contain" }} />
          : <div style={{ fontSize: 15, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 7.5, color: accent, letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700 }}>
          Buy &bull; Sell &bull; Trust
        </div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 40, height: 40, border: "1px solid #E5E5E5", borderRadius: 4, padding: 2 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardDarkGold({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  const text = colorScheme?.text || "#C9A84C";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#1A1A1A", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.25)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: `linear-gradient(90deg, ${accent}, ${text})` }} />
      <div style={{ position: "absolute", left: 20, top: 20, display: "flex", alignItems: "center", gap: 8 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 24, height: 24, objectFit: "contain" }} />}
        <div style={{ fontSize: 11, fontWeight: 700, color: "#fff" }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 20, top: 90 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 8, color: text, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 20, bottom: 22, fontSize: 7.5, color: "rgba(255,255,255,0.6)", lineHeight: 1.7 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 44, height: 44, background: "#fff", padding: 3, borderRadius: 4 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(true)}
    </div>
  );
}

export function ComplimentaryCardDarkGoldBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  const text = colorScheme?.text || "#C9A84C";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#1A1A1A", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.25)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: `linear-gradient(90deg, ${accent}, ${text})` }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 48, height: 48, objectFit: "contain" }} />
          : <div style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 8, color: text, letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700 }}>
          Buy &bull; Sell &bull; Trust
        </div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 40, height: 40, background: "#fff", padding: 3, borderRadius: 4 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(true)}
    </div>
  );
}

export function ComplimentaryCardMinimalLine({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#525252";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 4 }}>
      <div style={{ position: "absolute", left: 22, top: 22, display: "flex", alignItems: "center", gap: 6 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 16, height: 16, objectFit: "contain" }} />}
        <div style={{ fontSize: 8, fontWeight: 700, color: "#1A1A1A", letterSpacing: "0.1em", textTransform: "uppercase" }}>{data.companyName}</div>
      </div>
      <div style={{ position: "absolute", left: 22, right: 22, top: 44, height: 1, background: "#E5E5E5" }} />
      {data.personName && (
        <div style={{ position: "absolute", left: 22, top: 90 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1A1A" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 8, color: accent, marginTop: 3, fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 22, bottom: 22, fontSize: 7, color: "#A3A3A3", lineHeight: 1.7 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 22, bottom: 22, width: 38, height: 38 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardMinimalLineBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#525252";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 4 }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 32, height: 32, objectFit: "contain" }} />
          : <div style={{ fontSize: 12, fontWeight: 700, color: "#1A1A1A", letterSpacing: "0.1em", textTransform: "uppercase" }}>{data.companyName}</div>
        }
        <div style={{ width: 30, height: 1, background: "#E5E5E5" }} />
        <div style={{ fontSize: 7, color: accent, letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700 }}>
          Buy &bull; Sell &bull; Trust
        </div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 22, bottom: 22, width: 34, height: 34 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardSplit({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "38%", background: accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 36, height: 36, objectFit: "contain" }} />}
      </div>
      <div style={{ position: "absolute", left: "42%", top: 18, right: 16 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
        {data.personName && (
          <>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A", marginTop: 16 }}>{data.personName}</div>
            {data.personRole && <div style={{ fontSize: 7.5, color: accent, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>{data.personRole}</div>}
          </>
        )}
      </div>
      <div style={{ position: "absolute", left: "42%", bottom: 20, fontSize: 7, color: "#737373", lineHeight: 1.6 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 14, bottom: 14, width: 36, height: 36 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardSplitBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "38%", background: accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 40, height: 40, objectFit: "contain" }} />}
      </div>
      <div style={{ position: "absolute", left: "42%", top: 0, bottom: 0, right: 16, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
        <div style={{ fontSize: 7.5, color: accent, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>Buy &bull; Sell &bull; Trust</div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 14, bottom: 14, width: 36, height: 36 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

// ── Customizable (color-combo picker) front + back ─────────────────

export function ComplimentaryCardCustom({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme: ColorScheme }) {
  const { accent, text } = colorScheme;
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: accent, fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.2)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 4, background: text }} />
      <div style={{ position: "absolute", left: 20, top: 24, display: "flex", alignItems: "center", gap: 8 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 26, height: 26, objectFit: "contain" }} />}
        <div style={{ fontSize: 12, fontWeight: 700, color: text }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 20, top: 94 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 8, color: text, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 20, bottom: 22, fontSize: 7.5, color: "#fff", lineHeight: 1.7 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
        {(data.companyCity || data.companyState) && <div>{[data.companyCity, data.companyState].filter(Boolean).join(", ")}</div>}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 44, height: 44, background: "#fff", padding: 3, borderRadius: 4 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(true)}
    </div>
  );
}

export function ComplimentaryCardCustomBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme: ColorScheme }) {
  const { accent, text } = colorScheme;
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8, border: `1.5px solid ${accent}` }}>
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 6, background: accent }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 52, height: 52, objectFit: "contain" }} />
          : <div style={{ fontSize: 18, fontWeight: 700, color: accent }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 8.5, color: "#525252", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700 }}>
          Buy &bull; Sell &bull; Trust
        </div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 16, bottom: 16, width: 36, height: 36 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardDiagonal({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: -60, top: -20, width: 220, height: CARD_H + 80, background: accent, transform: "rotate(-9deg)", transformOrigin: "top left" }} />
      <div style={{ position: "absolute", left: 16, top: 20, width: 70 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 32, height: 32, objectFit: "contain" }} />}
      </div>
      <div style={{ position: "absolute", left: 140, top: 20, right: 16 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: "#1A1A1A", letterSpacing: "0.04em" }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 140, top: 88 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 7.5, color: accent, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 140, bottom: 20, fontSize: 7, color: "#737373", lineHeight: 1.6 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 14, bottom: 14, width: 34, height: 34 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardDiagonalBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", right: -60, bottom: -20, width: 220, height: CARD_H + 80, background: accent, transform: "rotate(-9deg)", transformOrigin: "bottom right" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 8, paddingLeft: 24 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 40, height: 40, objectFit: "contain" }} />
          : <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 7.5, color: accent, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>Buy &bull; Sell &bull; Trust</div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", left: 14, bottom: 14, width: 34, height: 34 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardBottomBanner({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 20, top: 22, display: "flex", alignItems: "center", gap: 8 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 22, height: 22, objectFit: "contain" }} />}
        <div style={{ fontSize: 9.5, fontWeight: 700, color: "#1A1A1A", letterSpacing: "0.04em" }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 20, top: 70 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#1A1A1A" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 8, color: accent, marginTop: 3, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 46, background: accent, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px" }}>
        <div style={{ fontSize: 7, color: "#fff", lineHeight: 1.5 }}>
          {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
        </div>
        {data.qrCode && (
          <div style={{ width: 34, height: 34, background: "#fff", padding: 2, borderRadius: 3, flexShrink: 0 }}>
            <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </div>
        )}
      </div>
      {poweredByCard(true)}
    </div>
  );
}

export function ComplimentaryCardBottomBannerBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 46, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 40, height: 40, objectFit: "contain" }} />
          : <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 7.5, color: accent, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>Buy &bull; Sell &bull; Trust</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 46, background: accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {data.qrCode && (
          <div style={{ width: 34, height: 34, background: "#fff", padding: 2, borderRadius: 3 }}>
            <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </div>
        )}
      </div>
      {poweredByCard(true)}
    </div>
  );
}

export function ComplimentaryCardCenteredBadge({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#1A1A1A";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8, border: `1px solid ${accent}` }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 20px" }}>
        {data.companyLogo ? (
          <div style={{ width: 40, height: 40, borderRadius: "50%", border: `2px solid ${accent}`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: "80%", height: "80%", objectFit: "contain" }} />
          </div>
        ) : (
          <div style={{ fontSize: 12, fontWeight: 700, color: accent }}>{data.companyName}</div>
        )}
        {data.personName && (
          <>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A", marginTop: 6, textAlign: "center" }}>{data.personName}</div>
            {data.personRole && <div style={{ fontSize: 7.5, color: accent, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700 }}>{data.personRole}</div>}
          </>
        )}
        <div style={{ fontSize: 7, color: "#737373", lineHeight: 1.5, textAlign: "center", marginTop: 4 }}>
          {[data.companyPhone, data.companyEmail].filter(Boolean).join(" | ")}
        </div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 12, bottom: 12, width: 30, height: 30 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardCenteredBadgeBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#1A1A1A";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8, border: `1px solid ${accent}` }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: "0 20px" }}>
        {data.companyLogo ? (
          <div style={{ width: 44, height: 44, borderRadius: "50%", border: `2px solid ${accent}`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: "80%", height: "80%", objectFit: "contain" }} />
          </div>
        ) : (
          <div style={{ fontSize: 13, fontWeight: 700, color: accent }}>{data.companyName}</div>
        )}
        <div style={{ fontSize: 7.5, color: accent, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700 }}>Buy &bull; Sell &bull; Trust</div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 12, bottom: 12, width: 30, height: 30 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardCornerAccent({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", right: -45, top: -45, width: 90, height: 90, background: accent, transform: "rotate(45deg)" }} />
      {data.qrCode && (
        <div style={{ position: "absolute", right: 10, top: 10, width: 26, height: 26 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain", filter: "brightness(0) invert(1)" }} />
        </div>
      )}
      <div style={{ position: "absolute", left: 20, top: 22, display: "flex", alignItems: "center", gap: 8 }}>
        {data.companyLogo && <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 22, height: 22, objectFit: "contain" }} />}
        <div style={{ fontSize: 9.5, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
      </div>
      {data.personName && (
        <div style={{ position: "absolute", left: 20, top: 100 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A" }}>{data.personName}</div>
          {data.personRole && <div style={{ fontSize: 7.5, color: accent, marginTop: 2, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{data.personRole}</div>}
        </div>
      )}
      <div style={{ position: "absolute", left: 20, bottom: 20, fontSize: 7, color: "#737373", lineHeight: 1.6 }}>
        {[data.companyPhone, data.companyEmail].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
      {poweredByCard(false)}
    </div>
  );
}

export function ComplimentaryCardCornerAccentBack({ data, colorScheme }: { data: ComplimentaryCardData; colorScheme?: ColorScheme }) {
  const accent = colorScheme?.accent || "#F47B20";
  return (
    <div style={{ width: CARD_W, height: CARD_H, position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Arial, sans-serif", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", borderRadius: 8 }}>
      <div style={{ position: "absolute", left: -45, bottom: -45, width: 90, height: 90, background: accent, transform: "rotate(45deg)" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
        {data.companyLogo
          ? <img src={data.companyLogo} alt="" crossOrigin="anonymous" style={{ width: 40, height: 40, objectFit: "contain" }} />
          : <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A" }}>{data.companyName}</div>
        }
        <div style={{ fontSize: 7.5, color: accent, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>Buy &bull; Sell &bull; Trust</div>
      </div>
      {data.qrCode && (
        <div style={{ position: "absolute", right: 10, top: 10, width: 26, height: 26 }}>
          <img src={data.qrCode} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      )}
      {poweredByCard(false)}
    </div>
  );
}

export const COMPLIMENTARY_CARD_DESIGNS = [
  { id: "orange", name: "Orange", Component: ComplimentaryCardOrange, BackComponent: ComplimentaryCardOrangeBack, hasBack: true },
  { id: "white", name: "White", Component: ComplimentaryCardWhite, BackComponent: ComplimentaryCardWhiteBack, hasBack: true },
  { id: "dark-gold", name: "Dark Gold", Component: ComplimentaryCardDarkGold, BackComponent: ComplimentaryCardDarkGoldBack, hasBack: true },
  { id: "minimal-line", name: "Minimal Line", Component: ComplimentaryCardMinimalLine, BackComponent: ComplimentaryCardMinimalLineBack, hasBack: true },
  { id: "split", name: "Split", Component: ComplimentaryCardSplit, BackComponent: ComplimentaryCardSplitBack, hasBack: true },
  { id: "diagonal", name: "Diagonal Cut", Component: ComplimentaryCardDiagonal, BackComponent: ComplimentaryCardDiagonalBack, hasBack: true },
  { id: "bottom-banner", name: "Bottom Banner", Component: ComplimentaryCardBottomBanner, BackComponent: ComplimentaryCardBottomBannerBack, hasBack: true },
  { id: "centered-badge", name: "Centered Badge", Component: ComplimentaryCardCenteredBadge, BackComponent: ComplimentaryCardCenteredBadgeBack, hasBack: true },
  { id: "corner-accent", name: "Corner Accent", Component: ComplimentaryCardCornerAccent, BackComponent: ComplimentaryCardCornerAccentBack, hasBack: true },
  { id: "custom", name: "Custom Colors", Component: ComplimentaryCardCustom, customizable: true, BackComponent: ComplimentaryCardCustomBack, hasBack: true },
];

