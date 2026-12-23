import type { Entry } from "./venue";
function save(url: string, name: string) {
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
export function scoreCard(
  title: string,
  heading: string,
  detail: string,
  highlight: string,
  day: string,
  booth = false,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#06131f");
  bg.addColorStop(0.53, booth ? "#084883" : "#133b3d");
  bg.addColorStop(1, "#051925");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);
  if (booth) {
    const image = document.querySelector<HTMLImageElement>("#skyBackdrop");
    if (image?.complete && image.naturalWidth) {
      ctx.globalAlpha = 0.22;
      ctx.drawImage(image, 0, 0, 1200, 630);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#001833bb";
    ctx.fillRect(0, 222, 1200, 212);
  }
  ctx.strokeStyle = booth ? "#7ee7ff" : "#d8b571";
  ctx.lineWidth = 3;
  ctx.strokeRect(27, 27, 1146, 576);
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, 1128, 558);
  ctx.textAlign = "center";
  const line = (text: string, y: number, size: number, color: string) => {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px Georgia";
    ctx.fillText(text, 600, y, 1050);
  };
  if (booth)
    line("C L O U D 9    /    F A N   C H A L L E N G E", 86, 19, "#a0edff");
  line("◆   PERFECT STEAL   ◆", booth ? 145 : 123, 42, "#f2ca78");
  line(title.toUpperCase(), 195, 30, "#9fdbd5");
  line(heading.toUpperCase(), 315, 74, "#fff2cc");
  line(detail, 393, 42, "#f2ca78");
  line(highlight, 482, 28, "#c0ede9");
  line(day, 552, 24, "#aac6c6");
  save(canvas.toDataURL("image/png"), day + ".png");
}
