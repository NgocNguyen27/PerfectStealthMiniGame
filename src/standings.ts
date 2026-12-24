import { rank, type Board, type Entry } from "./venue";

export function escapeText(text: string) {
  const span = document.createElement("span");
  span.textContent = text;
  return span.innerHTML;
}
export function standings(all: Entry[], board: Board = "hill") {
  const rows = rank(all, board);
  const body = Array.from({ length: 10 }, (_, i) => {
    const r = rows[i];
    return (
      '<tr class="' +
      (r ? "filled" : "vacant") +
      '"><td>' +
      String(i + 1).padStart(2, "0") +
      "</td><td>" +
      (board === "hill" && r && r.value >= 9 ? "♛ " : "") +
      escapeText(r?.alias ?? "—") +
      "</td><td>" +
      (r?.value ?? "—") +
      "</td><td>" +
      (r?.fastestMs === undefined ? "—" : r.fastestMs + " ms") +
      "</td></tr>"
    );
  }).join("");
  return (
    '<table class="standings" aria-label="Top ten win streaks"><thead><tr><th>Rank</th><th>Player</th><th>Streak</th><th title="Best steal timing during the streak">Fastest</th></tr></thead><tbody>' +
    body +
    "</tbody></table>"
  );
}
