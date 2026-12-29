# Naruto Living World for SillyTavern

The game window for the *Naruto RPG: The Living World* card, made for SillyTavern. It reads the `### WORLD STATE ###` header the bot prints and shows it as health bars, wounds, jutsu, people, maps, missions and saves. It also trims the lore the AI gets and slips it a hidden reminder before each reply. In chats that don't use the card it does nothing.

Version 0.2.0. Tested with SillyTavern 1.20.1 and bot V0.6.1 (SillyTavern edition). It reads any version of the card from V0.5.2 on, but only V0.6.1 was tried here.

This is a project of its own. It began as a copy of the [Lumiverse extension](https://github.com/Asbachh/naruto-living-world-extension) 0.37.1, and the two now live apart: a fix to something both have must be made in both.

## Install

1. In SillyTavern, open **Extensions** (the three cubes) and click **Install extension**.
2. Paste this address and click **Install just for me** (or **Install**):

   ```
   https://github.com/Asbachh/naruto-living-world-extension-sillytavern
   ```

3. SillyTavern warns that this isn't one of its own extensions. Click **Yes, install it**. The download takes a few seconds.
4. Open a chat with the Naruto card.

To update, open **Extensions**, **Manage extensions**, and click the update button next to *Naruto Living World*.

**By hand:** download this repository as a ZIP, unpack it into `data/default-user/extensions/naruto-living-world-extension-sillytavern` in your SillyTavern folder, and reload. If you use another user name in SillyTavern, take that folder instead of `default-user`. Install it one way only, or it loads twice.

## If a setting would break the game

A box appears under the top bar and names it. **Put them right** changes everything on the list, **Leave it** keeps things as they are and doesn't ask again about the same list. After a change you can press **Put the old values back**, also later, under **Extensions**, **Naruto Living World**.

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
| Status | HP, chakra, the current fight and its guide, your powers, wounds and conditions, what rest gives back, who is with you |
| Sheet | Style ranks and identity; in Dice Mode also the stats and rolls |
| Jutsu | What you know, what you have stored, and powers you make and draw yourself |
| People | A page for everyone your character has met or heard of, what your story has in store for them, and the Bingo Book |
| Map | The world, the five great villages, and floor plans of 40 buildings, as they stand at this point of your story |
| World | Events and news your character knows of, what is coming up, missions, summoning contracts, and what you changed |
| Saves | Named saves, one autosave per day in the story, a switch for each of the 20 features, and settings |

- Drag it by its head, or by the button it folds into.
- Buttons put a line in the message box. They never send it.
- While you have a form open, the window waits with new values until you save or cancel.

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

**Settings** on the **Saves** tab says how many portraits it has, and how many of your own it found.

## What it keeps, and where

| What | Where |
|---|---|
| Saves, settings, your own powers and drawings | Small files on your SillyTavern server, in `user/files`, named `naruto-living-world_…`. Computer and phone share them |
| Changes you make by hand in the window, opened seals | In that chat's own file |
| Window place and size | In the browser |

It never edits a message. It talks to your SillyTavern server and to nobody else.

The hidden note stands just before your last message. To read it, open the **…** menu on a reply, choose **Prompt**, and look at the raw prompt.

## Remove

Under **Extensions**, **Naruto Living World**, untick **On in Naruto chats**: the window, the note and Smart pages stop at once. To remove it for good, delete it under **Manage extensions**. Your saves stay in `user/files` until you delete them.

## For developers

`bun install`, then `bun test`, `bun run typecheck`, `bun run build`. Commit `dist/`: SillyTavern loads it as it is. The build also puts the four files a player needs into `install/`, which isn't committed.

| Path | What it is |
|---|---|
| `index.js`, `manifest.json` | What SillyTavern loads. Small on purpose; the game is loaded once a Naruto chat is open |
| `portraits/` | The portraits, and `list.json` with their names, which the build writes |
| `src/st/` | Everything that knows SillyTavern: chat, storage, lore, prompt, window, settings |
| `src/backend.ts`, `src/frontend.ts`, `src/frontend/`, `src/shared/`, `src/data/` | The features. They only know the calls in `src/st/host.ts` |

Two tests need the real card. In a shell with `NARUTO_CARD` set to the card's path and `KIT` to the kit's `tools` folder:

- `bun test test/pages.test.ts` holds Smart pages against every page of the card.
- `PART=0/6 bun test test/scan.test.ts` (to `5/6`, side by side) compares the reading of trigger words with the kit's simulator in 1,124 scenes.

To add or change portraits, put WebP pictures into `portraits/`, or fill the whole folder from one with your originals: `bun run portraits "<folder>"` crops and shrinks them to the window's size (it needs Python with Pillow). Then build, or SillyTavern won't know about them, and commit `portraits/` with `list.json`.

After a new version of the lorebooks, run the scripts `catalog`, `events`, `roads` and `scenes` from `package.json` with the paths of the new books, then build.

## Sources and credits

The portraits are pictures from the *Naruto* anime and belong to their owners (Masashi Kishimoto, Shueisha, TV Tokyo, Pierrot). This is a free fan project with no connection to them.

The stats are those of the first three official databooks, as transcribed by the Naruto fan wikis (Narutopedia and Moegirlpedia). The village marks, summons and map paintings are original drawings. The world's coastline is traced from ShadowRebirth's *The Elemental Nations*, and Konohagakure's layout follows a village map by Cooro; the other four villages take ideas from maps by RALEX (@AlexFarkas_Pato).
