// Local coordinates in hundredths of an arena unit. Nose points up.
// Everything is sampled from flight time so rewinding never respawns particles.
type Paint = string | CanvasGradient;
export function ordnance(c: CanvasRenderingContext2D) {
  const tau = Math.PI * 2;
  function poly(fill: Paint, ...v: number[]) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(v[0], v[1]);
    for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1]);
    c.closePath();
    c.fill();
  }
  function disk(x: number, y: number, r: number, fill: Paint) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = fill;
    c.fill();
  }
  function halo(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    disk(x, y, r, g);
  }
  function band(w: number, ...colors: string[]) {
    const g = c.createLinearGradient(-w, 0, w, 0);
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    return g;
  }
  function trail(time: number, meteor: boolean) {
    const width = meteor ? 55 : 18,
      base = meteor ? 0 : 73;
    c.save();
    c.translate(0, base);
    halo(0, 22, width * 2.4, meteor ? "#ff4500ef" : "#ffa51dee");
    for (let i = 0; i < 6; i++) {
      const x = (i % 2 ? 1 : -1) * width * Math.floor(i / 2) * 0.34;
      const h =
        (meteor ? 230 : 129) *
        (1 - i * 0.11) *
        (1 + 0.13 * Math.sin(time * 0.052 + i * 13));
      const r = width * (1 - i * 0.09);
      const sway = Math.sin(time * 0.033 + i * 4.3) * r * 0.46;
      const core = [
        "#ff38009a",
        "#ff7000c9",
        "#ffb311",
        "#ffd82f",
        "#fff28c",
        "#fffde8",
      ][i];
      const plume = c.createLinearGradient(0, 0, 0, h);
      plume.addColorStop(0, core);
      plume.addColorStop(0.45, core);
      plume.addColorStop(1, "#ff460000");
      c.fillStyle = plume;
      c.beginPath();
      c.moveTo(x - r, 0);
      c.bezierCurveTo(
        x - r,
        h * 0.45,
        x + sway - r * 0.22,
        h * 0.67,
        x + sway,
        h,
      );
      c.bezierCurveTo(x + sway + r * 0.22, h * 0.67, x + r, h * 0.54, x + r, 0);
      c.fill();
    }
    for (let i = 0; i < 23; i++) {
      const f = (time * 0.0019 + i * 0.618) % 1;
      const x = Math.sin(i * 7.5) * (width + f * 34);
      const y = (meteor ? 231 : 140) * f;
      c.globalAlpha = 1 - f;
      poly(
        i % 3 ? "#ffb22b" : "#fff7ba",
        x - 2,
        y,
        x + 1,
        y - 6,
        x + 2,
        y,
        x + Math.sin(i) * 5,
        y + 9 + 12 * f,
      );
    }
    c.restore();
  }
  function rocket(time: number) {
    trail(time, false);
    const hull = band(
      22,
      "#1c253e",
      "#56748b",
      "#effaff",
      "#95adc7",
      "#425076",
      "#171832",
    );
    const brass = band(
      24,
      "#834127",
      "#ffc657",
      "#fff4ae",
      "#d17a2e",
      "#542239",
    );
    const red = band(22, "#540f23", "#d52c35", "#ff8461", "#ef3034", "#741329");
    poly("#111c36", -18, 37, -24, 77, 24, 77, 18, 37);
    c.fillStyle = brass;
    c.fillRect(-21, 64, 42, 7);
    c.fillStyle = "#fff7a3";
    c.fillRect(-18, 74, 36, 5);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      poly("#161932", 12, 6, 47, 56, 47, 77, 14, 58);
      poly("#c9273e", 17, 17, 43, 56, 43, 70, 15, 53);
      poly("#ffbc48", 18, 26, 44, 59, 44, 64, 18, 46);
      c.restore();
    }
    poly(
      "#0e1929",
      0,
      -111,
      24,
      -46,
      24,
      47,
      17,
      62,
      -17,
      62,
      -24,
      47,
      -24,
      -46,
    );
    poly(hull, -21, -44, 21, -44, 21, 47, 15, 56, -15, 56, -21, 47);
    poly(red, 0, -107, 14, -73, 22, -46, -22, -46, -14, -73);
    poly("#ffd0a2", 0, -98, -7, -61, -13, -56);
    c.fillStyle = brass;
    c.fillRect(-23, -48, 46, 8);
    c.fillRect(-22, 35, 44, 6);
    c.fillStyle = "#182644";
    c.fillRect(-22, -38, 44, 6);
    for (let i = 0; i < 3; i++)
      poly(
        "#23364b",
        -13,
        7 + i * 7,
        13,
        7 + i * 7,
        8,
        11 + i * 7,
        -13,
        11 + i * 7,
      );
    disk(0, -15, 13, "#182032");
    disk(0, -15, 10, brass);
    disk(0, -15, 7, "#ec2a14");
    disk(0, -15, 4, "#fff9da");
    halo(0, -15, 24, "#ff651caa");
    poly(
      "#fffde2",
      0,
      -18,
      2,
      -16,
      19,
      -15,
      2,
      -14,
      0,
      -11,
      -2,
      -14,
      -19,
      -15,
      -2,
      -16,
    );
  }
  function meteor(time: number) {
    trail(time, true);
    halo(0, 0, 113, "#ff5c06ff");
    c.rotate(time * 0.0028);
    const crust = band(
      60,
      "#f34a13",
      "#ffdf57",
      "#fff8ae",
      "#ffad1e",
      "#fc4513",
    );
    poly(
      crust,
      -63,
      -13,
      -44,
      -49,
      -9,
      -63,
      37,
      -51,
      61,
      -23,
      57,
      23,
      30,
      55,
      -15,
      61,
      -53,
      37,
    );
    // Split the crust into overlapping basalt plates with incandescent seams.
    const plates = [
      [-58, -12, -42, -45, -11, -58, -18, -31, -30, -8, -50, 4],
      [-4, -57, 33, -47, 42, -34, 14, -17, -13, -31],
      [45, -31, 56, -20, 53, 18, 36, 28, 17, 7, 17, -12],
      [-15, -26, 12, -13, 13, 7, -4, 23, -27, 9, -26, -6],
      [-57, 6, -33, -4, -31, 11, -13, 25, -23, 49, -49, 33],
      [-7, 28, 13, 12, 32, 31, 26, 51, -16, 55],
    ];
    for (const [i, v] of plates.entries()) {
      poly(i % 2 ? "#371d28" : "#57252a", ...v);
      const x = (v[0] + v[4]) * 0.5,
        y = (v[1] + v[5]) * 0.5;
      poly("#994033", v[0], v[1], v[2], v[3], v[4], v[5], x, y + 10);
      poly("#e96224", v[0], v[1], v[2], v[3], x - 3, y);
      poly("#21182a", v[4], v[5], v[6], v[7], v[8], v[9], x, y + 10);
    }
    poly("#ff9520", -23, -11, -6, 0, -2, 15, -10, 2);
    for (let i = 0; i < 9; i++) {
      c.rotate(2.4);
      const y = 66 + Math.sin(time * 0.009 + i) * 6;
      poly("#ff9420", -6, y, 3, y - 4, 8, y + 5, 0, y + 10);
      poly("#492336", -5, y, 3, y - 2, 4, y + 5, -1, y + 7);
    }
  }
  function bomb(time: number) {
    c.rotate(time * 0.0018 - 0.7);
    halo(0, 0, 95, "#ff3700c0");
    const iron = c.createRadialGradient(-23, -29, 3, 0, 0, 60);
    iron.addColorStop(0, "#74849a");
    iron.addColorStop(0.38, "#3a425b");
    iron.addColorStop(0.84, "#10142a");
    iron.addColorStop(1, "#5f2833");
    const gold = band(
      57,
      "#7c3d26",
      "#ffae2d",
      "#fff4a2",
      "#d68623",
      "#8d321c",
    );
    c.lineWidth = 6;
    c.strokeStyle = "#ffbd42";
    c.beginPath();
    c.moveTo(0, -64);
    c.quadraticCurveTo(6, -96, 30, -88);
    c.stroke();
    c.fillStyle = gold;
    c.fillRect(-17, -71, 34, 24);
    disk(0, 0, 59, "#150e20");
    disk(0, 0, 56, iron);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(1, s);
      poly(gold, -53, 16, -48, 30, 0, 36, 48, 30, 53, 16, 0, 22);
      for (const x of [-38, 38]) disk(x, 25, 3, "#522539");
      c.restore();
    }
    disk(0, 0, 28, gold);
    disk(0, 0, 23, "#360f23");
    disk(0, 0, 18, "#ed311b");
    poly("#fff4a1", -3, -14, 9, -14, 2, -2, 11, -2, -9, 16, -3, 3, -11, 3);
    halo(0, 0, 41, "#ff683399");
    c.translate(30, -88);
    halo(0, 0, 36, "#ff8200ff");
    disk(0, 0, 7, "#fffddd");
    for (let i = 0; i < 9; i++) {
      c.rotate(2.4);
      const h = 12 + 14 * Math.sin(i + time * 0.037) ** 2;
      poly("#ffe85c", -2, 6, 2, 6, 0, h);
    }
  }

  function arrow() {
    poly("#271b2c", -3, -49, 3, -49, 3, 64, -3, 64);
    poly("#f3ae49", -1, -46, 1, -46, 1, 54, -1, 54);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      poly("#174345", 0, 27, 11, 42, 11, 68, 0, 56);
      poly("#65ffda", 1, 37, 9, 46, 9, 57, 1, 52);
      poly("#42283a", 0, -76, 15, -36, 0, -42);
      poly(s > 0 ? "#ffd158" : "#fff8cd", 0, -72, 12, -40, 0, -46);
      c.restore();
    }
    halo(0, -56, 24, "#ffc732b0");
  }
  function plasma(time: number) {
    const tail = c.createLinearGradient(0, 0, 0, 240);
    tail.addColorStop(0, "#b5ffff");
    tail.addColorStop(0.32, "#3fccffd8");
    tail.addColorStop(0.77, "#5955fa6a");
    tail.addColorStop(1, "#683bff00");
    poly(tail, -20, 0, 0, 235, 20, 0);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      const k = Math.sin(time * 0.032 + 2.1 * i);
      c.bezierCurveTo(47 * k, 55, -31 * k, 96, 2 * k, 201);
      c.strokeStyle = tail;
      c.lineWidth = 3;
      c.stroke();
    }
    halo(0, 0, 57, "#127dfff0");
    disk(0, 0, 22, "#2ecaff");
    disk(0, 0, 16, "#99fffe");
    disk(0, -3, 11, "#fcfffe");
    poly("#ffffff", 0, -12, -2, -1, -34, 1, -2, 3, 0, 18, 2, 3, 34, 1, 2, -1);
  }
  return (
    kind: "rocket" | "meteor" | "bomb" | "arrow" | "plasma" | "pulse",
    x: number,
    y: number,
    angle: number,
    time: number,
  ) => {
    c.save();
    c.translate(x, y);
    c.scale(0.01, 0.01);
    if (kind === "bomb") bomb(time);
    else {
      c.rotate(angle);
      if (kind === "rocket") rocket(time);
      else if (kind === "meteor") meteor(time);
      else if (kind === "arrow") arrow();
      else plasma(time);
    }
    c.restore();
  };
}
