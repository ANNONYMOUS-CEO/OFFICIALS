/** Tables the person has made and saved, kept on this device, to bring into a typed document later. */
import type { TableDoc } from "./tablepdf";
import { tablePicture } from "./tablepic";
export type SavedTable = { id: string; name: string; doc: TableDoc; png: string; at: number };
const KEY = "officials_my_tables";
export function listTables(): SavedTable[] { try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
function put(a: SavedTable[]) { localStorage.setItem(KEY, JSON.stringify(a)); }
export function saveTable(doc: TableDoc, name?: string): SavedTable {
  const nm = (name || doc.title || "Table").trim().slice(0, 60) || "Table"; const png = tablePicture(doc); const all = listTables();
  const old = all.find((t) => t.name.toLowerCase() === nm.toLowerCase()); const row: SavedTable = { id: old?.id || "t" + Math.random().toString(36).slice(2, 9), name: nm, doc, png, at: Date.now() };
  put([...all.filter((t) => t.id !== row.id), row]); return row;
}
export function deleteTable(id: string) { put(listTables().filter((t) => t.id !== id)); }
