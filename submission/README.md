# Perfect Steal · Submission kit

**Working draft • Category 3 — Event Mini Game**

Read the [official rules](https://cloud9.devpost.com/rules) and [category brief](https://cloud9.devpost.com/details/submission-specifics). Submission closes **12 January 2027 at 11:00 a.m. PST**, equivalent to **13 January at 02:00 in Vietnam**. Plan to keep judge access free and working through **4 February at 06:00 in Vietnam**.

## Materials

- [English Devpost draft and test instructions](DEVPOST.md). Copy the pitch, description and testing sections into their respective fields. Convert relative Markdown links to public URLs after publishing.
- [Recording script, shot list and YouTube description](VIDEO.md) and [English subtitle draft](DEMO.en.srt). Runtime target 2:22. Align the captions to the actual recording before upload.
- [Setup guide](../README.md), [MIT license](../LICENSE), [third-party notices](../public/licenses/README.md) and [media credits](../public/fx/CREDITS.md).

## Outstanding before submission

- [ ] **JetBrains tooling explanation.** Supply the actual tool, the action taken, a specific file or test and the result. Add this section to the Devpost description before submitting. Example structure for the author to complete — “I used [tool] to [action] in [file]. I verified [outcome] with [test].” This is a prompt, not a statement of work. A setup guide alone does not demonstrate use.
- [x] **Background provenance.** All three background files (`public/forest.png`, `public/arenas.png` and `public/sky.png`) are documented in the [arena artwork credits](../public/fx/CREDITS.md#arena-artwork).
- [ ] **Rights review.** Confirm the copyright holder in LICENSE. Check permission for every name, brand, image, voice and sound in the public repo, website and video. Confirm any required credits in the YouTube description. Avoid unlicensed marks or clips.
- [ ] **Public source link.** Publish the reviewed source on GitHub, GitLab or Bitbucket. Confirm MIT is detected, all game files are present and the instructions work from a fresh checkout. Exclude credentials, local play records, personal notes, private IDE configuration and test profiles.
- [ ] **Public web demo link.** Deploy the contents of `dist/` at the web root, using HTTPS. Verify `/?booth=1` and `/?display=1` in a signed-out browser. If the build changes the demo PIN, update the judge instructions. Use a unique non-sensitive PIN.
- [ ] **Public video link.** Record the end-to-end gameplay loop on the intended device, including a new challenger taking a seat. Publish to YouTube as Public, under three minutes. Verify playback and captions while signed out.
- [ ] **Final run.** On the target machine check sound, touch, keyboard, replay, another match, offline local hosting and the second monitor. Run a sustained session before making performance claims. Enter all three public links, methodology and tool details in Devpost. Use English for all submitted materials.
- [ ] **Optional workflow award.** Only if entering, provide a direct link to a real, documented JetBrains workflow story.

## Screenshot order and suggested captions

These 1600 × 900 captures are from production-build browser sessions using scripted keyboard input and sample aliases. Use them as stills. They do not replace live gameplay footage.

| Image | Suggested caption |
|---|---|
| [01 · Menu](gallery/01-menu.jpg) | CLOUD9 FAN EVENT · Meet Nimbus Sovereign, the special event boss. |
| [02 · Duel](gallery/02-duel.jpg) | Watch the approaching attacks and time your cast around Cloud Shield. |
| [03 · Replay](gallery/03-replay.jpg) | Blue beat Red by 103 ms. The winning hit landed 412 ms after the steal zone opened. |
| [04 · Handoff](gallery/04-handoff.jpg) | Linh holds the seat. Kai enters as the new challenger. |
| [05 · Spectator](gallery/05-spectator.jpg) | The local leaderboard follows the winner on a second screen. |
| [06 · Defense](gallery/06-defense.jpg) | A new match starts with the defending champion and a fresh score. |

## Release checks

Run in the repository root with Node.js 22.18+ and Chrome installed. The soak test takes 30 minutes. Record its result separately from the accelerated simulation.

```sh
npm ci
npm test
npm run build
npm run test:booth
npm run test:event
npm run test:soak -- 30
```

For a local demo, run `npm run preview` and open the URL printed by Vite. Use a fresh profile or sample aliases when capturing footage. Do not reset a live event board to prepare a recording.
