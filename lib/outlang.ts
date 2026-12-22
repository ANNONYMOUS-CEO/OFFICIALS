/** The language the finished words should come out in ("English" unless the person picks another), and the language they speak in. */
export const OUT_LANGS = ["English", "French", "Hausa", "Yoruba", "Igbo", "Nigerian Pidgin", "Arabic", "Same as I speak"];
const K = "officials_out_lang", D = "officials_speak_lang";
export const getOutLang = (): string => { try { return localStorage.getItem(K) || "English"; } catch { return "English"; } };
export const setOutLang = (v: string) => { try { localStorage.setItem(K, v); } catch { /* fine */ } };
export const getSpeakLang = (): string => { try { return localStorage.getItem(D) || "en-NG"; } catch { return "en-NG"; } };
export const setSpeakLang = (v: string) => { try { localStorage.setItem(D, v); } catch { /* fine */ } };
