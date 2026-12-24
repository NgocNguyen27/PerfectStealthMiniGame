// Display names appear on a public screen. Reject common abuse before it is
// saved. Moderators can still remove a single entry afterwards.
// The lists are ROT13 so that the source stays readable in public.
const rot = (text: string) =>
  text.replace(/[a-z]/g, (c) =>
    String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97),
  );
const anywhere = rot(
  "shpx fuvg ovgpu avttre avttn snttbg phag juber uvgyre erneqgneq chffl qvyqb wvmm",
).split(" ");
const alone = new Set(
  rot(
    "nff nefr pbpx qvpx snt gvgf phz encr encvfg fyhg xxx xvxr fcvp gjng cbea anmv fuvg",
  ).split(" "),
);
// Real names and places that contain a blocked word.
const safe = new RegExp(rot("fuvg(?=[nbv])|fphagubecr|favttre|chfflpng"), "g");
const leet: Record<string, string> = {
  "0": "o",
  "1": "i",
  "!": "i",
  "3": "e",
  "4": "a",
  "@": "a",
  "5": "s",
  $: "s",
  "7": "t",
};
export const tidyName = (text: string) =>
  text.normalize("NFC").trim().replace(/\s+/g, " ");
export function nameAllowed(name: string) {
  const plain = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[0134578!@$]/g, (c) => leet[c] ?? c);
  const words = plain.split(/[^a-z]+/).filter(Boolean);
  const joined = words.join("");
  // A stretched letter must not slip past the list.
  const spellings = [
    joined,
    ...[1, 2].map((keep) =>
      joined.replace(/(.)\1{2,}/g, (_, c: string) => c.repeat(keep)),
    ),
  ].map((text) => text.replace(safe, " "));
  return !(
    words.some((word) => alone.has(word)) ||
    alone.has(joined) ||
    anywhere.some((word) => spellings.some((text) => text.includes(word)))
  );
}

const first = [
  "Sky",
  "Storm",
  "Cloud",
  "Swift",
  "Nova",
  "Bolt",
  "Gale",
  "Echo",
];
const last = ["Fox", "Owl", "Wolf", "Hawk", "Lynx", "Otter", "Crane", "Raven"];
// Suggested names keep the queue moving when nobody wants to type.
export function suggestName(taken: string[] = [], random = Math.random) {
  const pick = (list: string[]) => list[Math.floor(random() * list.length)];
  for (let i = 0; i < 20; i++) {
    const name =
      pick(first) + " " + pick(last) + " " + (10 + Math.floor(random() * 90));
    if (!taken.some((t) => t.toLowerCase() === name.toLowerCase())) return name;
  }
  return "Player " + (taken.length + 1);
}
