import "@fontsource/barlow/latin-800.css";
import type { Entry, Crown } from "./venue";
const main = document.querySelector("main")!;
main.className = "";
main.innerHTML =
  '<section id="panel"><article><div class="eyeline">Perfect Steal · Live</div><h2>Waiting for arena</h2><p></p><div class="eyeline" id="crown"></div><p id="last"></p><div class="eyeline" id="board"></div><div id="top"></div></article></section>';
const put = (selector: string, s: string) =>
  (main.querySelector(selector)!.textContent = s);
try {
  const channel = new BroadcastChannel("perfect-steal-live");
  channel.onmessage = ({ data }) => {
    if (!data?.players) return;
    main.classList.toggle("booth", !!data.booth);
    main.dataset.boss = data.booth ? "5" : "0";
    put(".eyeline", data.booth ? "Cloud9 · Live" : "Perfect Steal · Live");
    const { players, scores, crown, phase, boss, top, lastHighlight } =
      data as {
        players: string[];
        scores: number[];
        crown?: Crown;
        best: number;
        phase: string;
        boss: string;
        top: Entry[];
        lastHighlight: string;
      };
    put(
      "h2",
      players[0]
        ? players[0] + "  " + scores.join(" – ") + "  " + players[1]
        : "Join the arena",
    );
    put(
      "p",
      players[0]
        ? boss + " · " + phase.toUpperCase()
        : "Press A or L on the game screen",
    );
    put(
      "#crown",
      crown
        ? "♛ " +
            crown.alias +
            " · " +
            crown.wins +
            (crown.wins === 1 ? " win" : " wins")
        : "Crown open",
    );
    put("#last", lastHighlight);
    put("#board", "Top 10 · King of the Hill");
    const list = main.querySelector("#top")!;
    list.replaceChildren();
    top.forEach((r, i) => {
      const row = document.createElement("div");
      row.className = "row";
      row.textContent =
        i +
        1 +
        "　" +
        r.alias +
        "　·　" +
        r.value +
        (r.value === 1 ? " win" : " wins") +
        (r.fastestMs === undefined ? "" : " · " + r.fastestMs + " ms");
      list.append(row);
    });
  };
  channel.postMessage("hello");
} catch {
  put("p", "This browser does not support the live display.");
}
