import "./style.css";
import "./menu.css";
import "./hud.css";
import "./event.css";
import "./challenge.css";

async function within<T>(task: Promise<T>, ms: number, message: string) {
  let timer: number | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}
async function boot() {
  const overlay = document.querySelector("#boot")!;
  try {
    if (new URLSearchParams(location.search).get("display") === "1") {
      const display = await within(
        import("./display"),
        60000,
        "The spectator display failed to load.",
      );
      await within(
        display.ready,
        12000,
        "3D graphics did not start. Check browser hardware acceleration and retry.",
      );
      overlay.remove();
      return;
    }
    const code = location.hash.match(/^#card=([\w-]+)$/)?.[1];
    if (code) {
      const [{ cardPage, decodeCard }] = await Promise.all([
        import("./card"),
        import("./fonts"),
      ]);
      const card = decodeCard(code);
      if (card) return void (await cardPage(card));
    }
    if (!document.createElement("canvas").getContext("webgl2"))
      throw Error("Enable hardware acceleration in a WebGL 2 browser.");
    overlay.textContent = "Loading arenas…";
    const images = ["/forest.webp", "/arenas.webp", "/sky.webp"].map((src) => {
      const img = new Image();
      img.src = src;
      if (src === "/sky.webp") {
        img.id = "skyBackdrop";
        img.hidden = true;
        document.body.append(img);
      }
      return img.decode();
    });
    const [game] = await within(
      Promise.all([import("./main"), ...images]),
      60000,
      "Game files or backgrounds took too long to load.",
    );
    overlay.textContent = "Preparing the arena…";
    // Give optional files a short head start for offline play. Slow downloads
    // continue in the background, without holding up the keyboard or the menu.
    const extras = Promise.allSettled([
      game.audioReady,
      game.portraitsReady,
      ...Array.from(document.fonts)
        .filter((font) => font.family.includes("Barlow"))
        .map((font) => font.load()),
    ]);
    await Promise.all([
      within(extras, 900, "Optional files are still downloading.").catch(
        () => {},
      ),
      within(
        game.spritesReady,
        12000,
        "Projectile images took too long to load.",
      ),
      within(
        game.arenaReady,
        12000,
        "3D graphics did not start. Check browser hardware acceleration and retry.",
      ),
      game.storageReady,
    ]);
    await game.warmEffects();
    game.enableInput();
    overlay.remove();
  } catch (e) {
    overlay.innerHTML = "<div><p></p><button>Retry</button></div>";
    overlay.querySelector("p")!.textContent =
      "Unable to start. " +
      (e instanceof Error ? e.message : "Check your connection.");
    overlay.querySelector("button")!.onclick = () => location.reload();
  }
}
void boot();
