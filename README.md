# Shinobi Chronicle for SillyTavern

The game window for the *Naruto RPG: The Living World* card. It turns the `### WORLD STATE ###` header the bot prints into health bars, wounds, jutsu, people, maps, missions and saves, trims the lore the AI gets, and slips it a hidden reminder before each reply.

It wakes only in that card's chats. It knows them by the card's name or, if you've renamed the card, by the card's own commands and arc codes. In any other chat there is no window, and nothing is added to what the AI reads, even if that bot prints the same kind of header.

Version 1.0.0, the same game as [Shinobi Chronicle for Lumiverse](https://github.com/Asbachh/Naruto-Living-World-Extension-Rework) 1.0.0. Tested in SillyTavern 1.20.1 with bot V0.7.0 (SillyTavern edition). It reads the card from V0.5.2 on.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/status.jpg" alt="Status: a body figure with numbered wounds, and conditions"><br><b>Status</b></td>
<td width="33%" valign="top"><img src="docs/sheet.jpg" alt="Sheet: a shinobi registration card and style ranks"><br><b>Sheet</b></td>
<td width="33%" valign="top"><img src="docs/people.jpg" alt="People: who is here now, with portraits"><br><b>People</b></td>
</tr>
<tr>
<td valign="top"><img src="docs/map.jpg" alt="Map: a painted map of the world"><br><b>Map</b></td>
<td valign="top"><img src="docs/world.webp" alt="Story: what you changed and who leads the villages"><br><b>World</b></td>
<td valign="top"><img src="docs/missions.jpg" alt="Story: missions with client, place, pay and due day"><br><b>Missions</b></td>
</tr>
</table>

## Install

1. In SillyTavern, open **Extensions** (the three cubes) and click **Install extension**.
2. Paste this address and click **Install just for me** (or **Install**):

   ```
   https://github.com/Asbachh/naruto-living-world-extension-sillytavern
   ```

3. SillyTavern warns that this isn't one of its own extensions. Click **Yes, install it**. The download takes a few seconds.
4. Open a chat with the Naruto card.

To update, open **Extensions**, **Manage extensions**, and click the update button next to *Shinobi Chronicle*.

**By hand:** download this repository as a ZIP, unpack it into `data/default-user/extensions/naruto-living-world-extension-sillytavern` in your SillyTavern folder, and reload. If you use another user name in SillyTavern, take that folder instead of `default-user`. Install it one way only, or it loads twice.

## Coming from Naruto Living World 0.2

Just update: this takes its place. Your saves, your corrections in each chat, your switches and your own portraits stay.

- **Gone:** your character's looks and your own pictures, summoning contracts, jutsu you made yourself, and the drawing studio. The persona's picture in SillyTavern is now the face on your registration card.
- **Saves** is now **Settings**, with your saves on its first page. **World** is now **Story**.
- What you made with the parts that are gone stays in `user/files` but isn't shown.

## If a setting would break the game

A box appears under the top bar and names it. **Put them right** changes everything on the list, **Leave it** keeps things as they are and doesn't ask again about the same list. After a change you can press **Put the old values back**, also later, under **Extensions**, **Shinobi Chronicle**.

| Setting | Needed | Changed to |
|---|---|---|
| Context size | 64,000 tokens | 100,000, or your model's limit |
| Response length | 2,000 tokens | 2,000 |
| Lore's share of the context | room for 70,000 tokens of lore | 100% |
| Lore limit in tokens | none, or 70,000 | none |
| Recursive scan | on, more than 3 steps | on, without a limit |
| Lorebook | attached to the character | attached |
| Display rules | allowed for the character | allowed |

A value that is good enough is left alone, and context, reply length and lore share are never lowered. If your model can't take 64,000 tokens, or you use Text Completion, the box says what is left for you to do.

These settings count for all your chats, not only this bot. A larger context can cost more per message with a paid model.

## The window

| Tab | Shows |
|---|---|
| Status | Your body with each wound where it is, conditions, what rest gives back, what the last reply changed; in a fight, everyone in it and a guide |
| Sheet | Registration card with your persona's picture, style ranks, gear; in Dice Mode also the stats |
| Jutsu | What you know and what you have stored, with what each costs right now |
| People | Who is here, a page for everyone your character has met or heard of, and the Bingo Book |
| Map | The world, the five great villages, and floor plans of buildings, as they stand at this point of your story |
| Story | What is going on and coming up, missions, events, what you changed in the world, and the ledger |
| Settings | Named saves, one autosave per day in the story, a switch for each of the 17 features, and options |

- Drag it by its head, or by the button it folds into. On a phone it starts folded.
- Buttons put a line in the message box. They never send it.
- While you have a form open, the window waits with new values until you save or cancel.

Everything in detail is in the [README of the Lumiverse version](https://github.com/Asbachh/Naruto-Living-World-Extension-Rework#in-detail); only installing and portraits differ.

## Smart pages

The card picks its lore by trigger words. Just before each reply, Smart pages goes over that choice:

- People's pages stop at the arc you're in.
- The pages of somebody who has left aren't sent, unless you name them.
- If a reply broke its header, the pages it would have cost you are brought back, and the AI is told how to write the line.

It changes one reply at a time and never the lorebook. Trigger words are read exactly as SillyTavern reads them.

## Portraits

961 portraits come with it: the main cast at their different ages and in their forms, minor characters, and background faces for people the story hasn't named. Whoever has none appears as a ninja in shadow.

To use your own, make a folder called `naruto-portraits` in `data/default-user/user/images/`, put the pictures in and reload the page. A picture with the same name as one that comes with it takes its place, and updates of the extension leave your folder alone.

- Name each picture after the person: `Kakashi Hatake.png`. PNG, JPG, WebP and AVIF work.
- For an age, a form or both, add brackets: `Naruto Uzumaki (Part I).png`, `Sasuke Uchiha (Sharingan).png`, `Naruto Uzumaki (Part I, Nine-Tails Cloak).png`. The ages are Part I, Shippuden, Young and Adult.
- Background faces for people the story hasn't named go in a second folder, `naruto-portraits-stand-ins`, with words that fit and a number: `old man worker 12.png`, `woman ninja leaf 3.png`.

**Options** on the **Settings** tab says how many it found in all.

## What it keeps, and where

| What | Where |
|---|---|
| Saves and settings | Small files on your SillyTavern server, in `user/files`, named `naruto-living-world_…`. Computer and phone share them |
| Corrections you make in the window, opened seals | In that chat's own file |
| Window place and size | In the browser |

It never edits a message. It talks to your SillyTavern server and to nobody else.

The hidden note stands just before your last message. To read it, open the **…** menu on a reply, choose **Prompt**, and look at the raw prompt.

## Remove

Under **Extensions**, **Shinobi Chronicle**, untick **On in Naruto chats**: the window, the note and Smart pages stop at once. To remove it for good, delete it under **Manage extensions**. Your saves stay in `user/files` until you delete them.

## For developers

`bun install`, then `bun run test`, `bun run typecheck`, `bun run build`. Commit `dist/`: SillyTavern loads it as it is. The build also puts what a player needs into `install/`, which isn't committed.

| Path | What it is |
|---|---|
| `index.js`, `manifest.json` | What SillyTavern loads. Small on purpose; the game is loaded once a Naruto chat is open |
| `src/st/`, `test-st/` | Everything that knows SillyTavern: chat, storage, lore, prompt, window, settings, and its tests |
| `src/` besides that, `test/` | The game, letter for letter as in the Lumiverse version. Don't change it here |
| `portraits/` | The portraits, and `list.json` with their names, which the build writes |

**Bringing over a new Lumiverse version:** commit it there, then `bun run sync <its folder>`, test, build, and raise the version in `package.json` and `manifest.json`. `synced.json` says what was brought over last. `scripts/wire.ts` exchanges three lines of the game when it is built, and `scripts/sync.ts` makes `src/st/pages.ts`, which is Smart pages with SillyTavern's reading of trigger words. If one of those passages has changed, they stop and say which.

Two tests need the real card. In a shell with `NARUTO_CARD` set to the card's path and `KIT` to the kit's `tools` folder:

- `bun test --preload ./scripts/wired.ts ./test-st/pages.test.ts` holds Smart pages against every page of the card.
- `PART=0/6 bun test --preload ./scripts/wired.ts ./test-st/scan.test.ts` (to `5/6`, side by side) compares the reading of trigger words with the kit's simulator in 1,124 scenes.

To add or change portraits, put WebP pictures into `portraits/`, or fill the whole folder from one with your originals: `bun run portraits "<folder>"` crops and shrinks them to the window's size (it needs Python with Pillow). Then build, or SillyTavern won't know about them, and commit `portraits/` with `list.json`.

## Sources and credits

The portraits are pictures from the *Naruto* anime and belong to their owners (Masashi Kishimoto, Shueisha, TV Tokyo, Pierrot). This is a free fan project with no connection to them.

The stats are those of the first three official databooks, as transcribed by the Naruto fan wikis (Narutopedia and Moegirlpedia). The village marks, and map paintings are original drawings. The world's coastline is traced from ShadowRebirth's *The Elemental Nations*, and Konohagakure's layout follows a village map by Cooro; the other four villages take ideas from maps by RALEX (@AlexFarkas_Pato).
