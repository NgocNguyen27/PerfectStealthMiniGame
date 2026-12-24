import { powers, strikeDamage, weapons, type Battle } from "./battle";
import { feedback } from "./fracture";

const el = (id: string) => document.getElementById(id)!;
export function setText(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
const seconds = (ms: number) => (Math.ceil(ms / 100) / 10).toFixed(1) + "s";

// Shared by the game and the spectator display.
export function healthBar(root: HTMLElement) {
  const health = el("health");
  const track = health.parentElement!;
  const armor = el("armor");
  const zone = el("zone");
  const hint = el("hint");
  const ghost = document.createElement("div");
  ghost.id = "ghost";
  health.before(ghost);
  const flash = document.createElement("div");
  flash.id = "damage-flash";
  health.after(flash);
  function paint(b: Battle, sim: number, live: boolean) {
    const total = Math.max(b.max, b.effective);
    const percent = (value: number) => (value / total) * 100 + "%";
    health.style.width = percent(b.hp);
    if (armor.hidden !== !b.armor) armor.hidden = !b.armor;
    armor.style.left = percent(b.hp);
    armor.style.width = percent(b.armor);
    zone.style.width = percent(weapons.player[0]);
    const left = b.blocked(sim);
    const skill = b.skills.find(
      (p) =>
        (!b.result || p.at <= b.result.at) &&
        sim >= p.at - 850 &&
        sim < p.at + powers[p.skill].duration,
    );
    const open =
      live &&
      sim >= 0 &&
      b.effective <= weapons.player[0] &&
      !left &&
      !b.result;
    track.classList.toggle("lethal", open);
    root.classList.toggle("stealing", open);
    hint.classList.toggle("block", !!skill && !open);
    if (hint.dataset.skill !== (skill?.skill ?? ""))
      hint.dataset.skill = skill?.skill ?? "";
    setText(
      hint,
      open
        ? "STEAL NOW"
        : skill
          ? sim < skill.at
            ? powers[skill.skill].label + " in " + seconds(skill.at - sim)
            : left
              ? (skill.skill === "cloud"
                  ? "Dodging · Returns in "
                  : b.boss === 3
                    ? "Returns in "
                    : "Invulnerable · ") + seconds(left)
              : skill.skill === "heal"
                ? "Renewal +" + b.healed
                : powers[skill.skill].label
          : b.armor
            ? "ICE ARMOR · " + b.armor
            : `▼  ${strikeDamage} HP STEAL ZONE`,
    );
    setText(
      el("hp"),
      b.hp.toLocaleString("en-US") +
        (b.armor ? " + " + b.armor : "") +
        " / " +
        b.max.toLocaleString("en-US"),
    );
    return total;
  }
  function react(b: Battle, time: number, total: number, still: boolean) {
    const response = feedback(b, time, still);
    ghost.style.width = (response.ghost / total) * 100 + "%";
    flash.style.opacity = String(response.flash * 0.45);
    track.style.transform = still
      ? "none"
      : "translate(" + response.shake * 3 + "px," + response.shake * -2 + "px)";
  }
  return { paint, react };
}
