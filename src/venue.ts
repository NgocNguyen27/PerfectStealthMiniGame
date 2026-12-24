import type { Side } from "./battle.ts";
export type Mode = "solo" | "duel" | "hill";
export type Entry = {
  id: string;
  day: string;
  board: string;
  alias: string;
  value: number;
  fastestMs?: number;
  at: number;
  match: string;
};
export const dayKey = (d = new Date()) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
const isHill = (r: Entry) =>
  r.board === "hill-1" || r.board === "hill-3" || r.board === "hill-5";
export type Board = "solo" | "hill";
export const rank = (rows: Entry[], board: Board = "hill") =>
  rows
    .filter((r) => (board === "solo" ? r.board === "solo-streak" : isHill(r)))
    .sort((a, b) => b.value - a.value || a.at - b.at)
    .slice(0, 10);
export const uid = () =>
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
export type Crown = {
  side: Side;
  alias: string;
  wins: number;
  fastestMs?: number;
  id: string;
  day: string;
};
export function reign(
  old: Crown | undefined,
  day: string,
  side: Side,
  alias: string,
  fastestMs: number,
) {
  const current = old?.day === day ? old : undefined;
  const defend = current?.side === side;
  return {
    shutdown: !defend && (current?.wins ?? 0) >= 3,
    crown: defend
      ? {
          ...current,
          wins: current.wins + 1,
          fastestMs: Math.min(current.fastestMs ?? Infinity, fastestMs),
        }
      : { side, alias, fastestMs, wins: 1, id: uid(), day },
  };
}
export class Venue {
  rows: Entry[] = [];
  db?: IDBDatabase;
  async open() {
    try {
      const req = indexedDB.open("perfect-steal", 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore("scores", { keyPath: "id" });
      };
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = req.onblocked = () => reject();
        setTimeout(reject, 1800);
      });
      const rows = await new Promise<Entry[]>((resolve, reject) => {
        const q = db.transaction("scores").objectStore("scores").getAll();
        q.onsuccess = () =>
          resolve(
            q.result.filter(
              (r: Entry) =>
                (isHill(r) || r.board === "solo-streak") &&
                typeof r.alias === "string" &&
                r.alias.length <= 16 &&
                (r.fastestMs === undefined ||
                  Number.isSafeInteger(r.fastestMs)) &&
                Number.isInteger(r.value),
            ),
          );
        q.onerror = () => reject();
        const timer = window.setTimeout(() => {
          db.close();
          reject();
        }, 1800);
        q.addEventListener("success", () => window.clearTimeout(timer));
        q.addEventListener("error", () => window.clearTimeout(timer));
      });
      this.rows = rows;
      this.db = db;
      db.onversionchange = () => {
        db.close();
        this.db = undefined;
      };
    } catch {
      this.db = undefined;
    }
  }
  change(row?: Entry) {
    this.rows = row ? [...this.rows.filter((r) => r.id !== row.id), row] : [];
    this.write((store) => (row ? store.put(row) : store.clear()));
  }
  remove(id: string) {
    this.rows = this.rows.filter((r) => r.id !== id);
    this.write((store) => store.delete(id));
  }
  private write(run: (store: IDBObjectStore) => void) {
    if (!this.db) return;
    try {
      const tx = this.db.transaction("scores", "readwrite");
      tx.onabort = () => {
        this.db = undefined;
      };
      run(tx.objectStore("scores"));
    } catch {
      this.db = undefined;
    }
  }
}
