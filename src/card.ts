import qrcode from "qrcode-generator";
import { save } from "./download";

export type Card = {
  title: string;
  heading: string;
  detail: string;
  highlight: string;
  day: string;
  booth: boolean;
};
const texts = ["title", "heading", "detail", "highlight", "day"] as const;

// The card travels in the URL fragment, which browsers never send to a server.
export function encodeCard(card: Card) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([...texts.map((key) => card[key]), card.booth ? 1 : 0]),
  );
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
export function decodeCard(code: string): Card | undefined {
  try {
    const bytes = Uint8Array.from(
      atob(code.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(data) || data.length !== 6) return;
    if (!data.slice(0, 5).every((t) => typeof t === "string" && t.length < 120))
      return;
    const [title, heading, detail, highlight, day, booth] = data;
    return { title, heading, detail, highlight, day, booth: booth === 1 };
  } catch {}
}
// A phone cannot open the booth computer's localhost address. Set
// VITE_PUBLIC_URL to the hosted game to offer codes from a local booth.
function publicUrl() {
  const hosted = import.meta.env.VITE_PUBLIC_URL as string | undefined;
  if (hosted) return hosted.replace(/\/$/, "") + "/";
  const { hostname, origin } = location;
  const local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(hostname);
  return local || !origin.startsWith("http") ? undefined : origin + "/";
}

export function drawCard(canvas: HTMLCanvasElement, card: Card) {
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#06131f");
  bg.addColorStop(0.53, card.booth ? "#084883" : "#133b3d");
  bg.addColorStop(1, "#051925");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);
  if (card.booth) {
    const image = document.querySelector<HTMLImageElement>("#skyBackdrop");
    if (image?.complete && image.naturalWidth) {
      ctx.globalAlpha = 0.22;
      ctx.drawImage(image, 0, 0, 1200, 630);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#001833bb";
    ctx.fillRect(0, 222, 1200, 212);
  }
  ctx.strokeStyle = card.booth ? "#7ee7ff" : "#d8b571";
  ctx.lineWidth = 3;
  ctx.strokeRect(27, 27, 1146, 576);
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, 1128, 558);
  ctx.textAlign = "center";
  const line = (text: string, y: number, size: number, color: string) => {
    ctx.fillStyle = color;
    ctx.font =
      size > 28
        ? `italic 900 ${size}px "Barlow Condensed", sans-serif`
        : `800 ${size}px Barlow, sans-serif`;
    ctx.fillText(text, 600, y, 1050);
  };
  if (card.booth)
    line("C L O U D 9    /    F A N   C H A L L E N G E", 86, 19, "#a0edff");
  line("PERFECT STEAL", card.booth ? 145 : 123, 54, "#f2ca78");
  line(card.title.toUpperCase(), 195, 34, "#9fdbd5");
  line(card.heading.toUpperCase(), 322, 92, "#fff2cc");
  line(card.detail, 398, 44, "#f2ca78");
  line(card.highlight, 482, 27, "#c0ede9");
  line(card.day, 552, 24, "#aac6c6");
}
const download = (canvas: HTMLCanvasElement, day: string) =>
  save(canvas.toDataURL("image/png"), day + ".png");

function drawCode(canvas: HTMLCanvasElement, text: string) {
  const code = qrcode(0, "L");
  code.addData(text, "Byte");
  code.make();
  const count = code.getModuleCount(),
    cell = 6,
    quiet = 4;
  canvas.width = canvas.height = (count + quiet * 2) * cell;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#04121f";
  for (let y = 0; y < count; y++)
    for (let x = 0; x < count; x++)
      if (code.isDark(y, x))
        ctx.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
}

export function showCard(card: Card) {
  const find = <T extends HTMLElement>(id: string) =>
    document.getElementById(id) as T;
  const dialog = find<HTMLDialogElement>("cardDialog");
  const preview = find<HTMLCanvasElement>("cardPreview");
  drawCard(preview, card);
  const base = publicUrl();
  find("cardCode").hidden = !base;
  if (base)
    drawCode(
      find<HTMLCanvasElement>("cardQr"),
      base + "#card=" + encodeCard(card),
    );
  find("cardDownload").onclick = () => download(preview, card.day);
  find("cardClose").onclick = () => dialog.close();
  dialog.showModal();
}

// The page a visitor sees on their phone after scanning the code.
export async function cardPage(card: Card) {
  const main = document.querySelector("main")!;
  main.className = "cardPage";
  main.innerHTML =
    '<canvas></canvas><button>Save image</button><a href="/">Play Perfect Steal</a>';
  await Promise.allSettled([
    document.fonts.load('italic 900 40px "Barlow Condensed"'),
    document.fonts.load("800 24px Barlow"),
  ]);
  const canvas = main.querySelector("canvas")!;
  drawCard(canvas, card);
  main.querySelector("button")!.onclick = () => download(canvas, card.day);
}
