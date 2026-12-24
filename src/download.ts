import type { Entry } from "./venue";
export function save(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = "perfect-steal-" + name;
  a.click();
}
export function exportBoard(rows: Entry[]) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }),
  );
  save(url, "local-scores.json");
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
