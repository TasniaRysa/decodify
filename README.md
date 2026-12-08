Decodify
# Decodify: Ashes of the Village & Journey Beyond the Stars

**Decodify** is a 2D Phaser 3 + TypeScript platformer built for the **Decode December: Online Preliminary Hackathon**.

## Story and Worlds

After dragons attack and burn a quiet village—destroying homes and taking her family—a young girl in a pink dress sets out through the burning ruins and into outer space to defeat the dragon horde, collect five hidden diamonds, and restore everything with the help of the village Elder.

### The Five Levels

| Level | World | Setting | Ability | Enemies & Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **1-1: Ashes of Home** | World 1: Burning Village | Burning village | Jump only | Purple Dragons (stompable), 15 coins, 1 hidden diamond, 1 checkpoint |
| **1-2: Crimson Skies** | World 1: Burning Village | Burning village | Jump + Sword | Purple & Red Dragons (sword-only flame crest), 18 coins, 1 diamond, 2 checkpoints |
| **1-3: Village Square Boss** | World 1: Burning Village | Village square | Jump + Sword | **Dragon Boss** (4 sword hits, fire breath), 17 coins, 1 diamond, pre-arena checkpoint |
| **2-1: Void Drift** | World 2: Outer Space | Outer space | Gravity Gun | Void Drones (2 rock strikes), anchored Space Rocks, 10 coins, 1 diamond, checkpoint |
| **2-2: Volcano-man's Core** | World 2: Outer Space | Outer space | Gravity Gun | **Volcano-man** (8 rock strikes, magma balls), Void Drones, 3+ rock anchors, 10 coins, 1 diamond |

## Custom Mechanics

- **Animated Intro & Ending Cutscenes:** Skippable (`Enter`) burning-village intro with flying dragons, fleeing villagers, burnt home, crying protagonist with falling teardrops, sad synthesized melody, and elderly storyteller voiceover; plus an ending that depends on diamonds: collecting all 5 is **mandatory** to restore the village and earn the **Perfect Restore** badge. Clear all 5 levels with fewer diamonds and you get the *Quest Incomplete* ending instead: the village stays burned and the game tells you which levels still hide a diamond.
- **Sword (`X` or `J`):** Active in Levels 1-2 and 1-3. Swings forward and backward simultaneously with a `0.35 s` cooldown. Required to defeat Red Dragons and the Dragon Boss.
- **Gravity Gun (`C` or `K`):** Active in Levels 2-1 and 2-2 (fixed per level so the `U` judge shortcut always grants the right weapon). Hurls the nearest anchored space rock in your facing direction (`0.5 s` cooldown). Space rocks respawn at their anchors after `3 s` to prevent softlocks.
- **Hearts, Fire Counter & Checkpoints:** The player has 3 hearts and `1.5 s` post-hit invulnerability. Dragon fire breath tracks a counter where every 3rd fire hit removes 1 heart. Losing all hearts, falling in pits, or hitting spikes respawns you at the last checkpoint with full hearts and reset boss HP (no game-over softlocks).
- **Dimensional Rocket Shop:** After defeating the Dragon Boss in 1-3, purchase the rocket for `30` coins (out of `50` coins across Levels 1-3, replayable anytime) to travel into World 2.
- **Reactive HUD & NPCs:** Nearby villagers, space crew, and the Elder cheer on good events and boo on mistakes (4 s cooldown). An untouchable Top Dragon taunts on mistakes (6 s cooldown), grumbles on diamond pickups, and gives idle taunts.

## Controls

| Action | Keys | Notes |
| :--- | :--- | :--- |
| Move | `A` / `D` or `ArrowLeft` / `ArrowRight` | Also navigates Level Select |
| Jump | `Space`, `Z`, `W`, or `ArrowUp` | Variable height; stomp Purple Dragons |
| Duck / drop through | `S` or `ArrowDown` | Drop through one-way platforms |
| Sword | `X` or `J` | Levels 1-2 & 1-3 (hits both directions, 0.35 s cooldown) |
| Gravity Gun | `C` or `K` | Levels 2-1 & 2-2 (hurls nearest space rock, 0.5 s cooldown) |
| Coach tip | `H` | Asks the Elder / Crew for a tip about how you keep dying (3 s cooldown) |
| Mute / Unmute | `M` | Mutes all synthesized audio and narration (persisted) |
| Confirm / Skip | `Enter` | Starts levels, advances Result, skips Intro/Travel/Ending |
| Restart level | `R` | Restarts from level start and clears checkpoint (twice on Title resets save) |
| Pause / Quit | `Esc` or `P`, then `Q` | Pauses gameplay; `Q` returns to Level Select |
| Tuning panel | `~` or `` ` `` | Live physics tuning panel |
| Judge unlock | `U` (on Level Select) | Immediately unlocks all 5 levels |

## Asset Credits

- **Visuals:** All sprites, tiles, effects, and cutscene art are procedurally generated at runtime on HTML5 Canvas in `src/core/textures.ts` and `src/core/background.ts`.
- **Audio:** All sound effects and melodies are synthesised in code via the Web Audio API (`src/systems/SoundManager.ts`); intro narration uses the browser Web Speech API when available with on-screen captions and silent fallback.

## AI Behavior (Living Reactions — Online & Offline)

- **What it does:** At level start and after every 3rd death in the same level, `src/ai/reactions.ts` builds a compact run context and sends a fire-and-forget `askLines` request via `src/ai/client.ts` to refresh NPC cheer/boo and Top Dragon taunt lines. Replies are sanitised (trimmed, stripped of markup/emojis, max 70 chars, 2–6 unique safe lines) and throttled (`>= 20 s` apart, 1 request in flight).
- **How to enable:** Create a `.env.local` file (never commit it) with:
  ```env
  VITE_AI_BASE_URL=/llm/v1
  VITE_AI_API_KEY=
  VITE_AI_MODEL=auto
  FREELLMAPI_URL=http://localhost:3001
  ```
- **Offline fallback:** The game ships with authored lines in `src/ai/lines.ts` (`>= 4` lines per character and mood). If the AI server is offline, times out, or returns an invalid reply, the session switches silently to built-in lines with zero stalls or errors. Check the Pause menu status line (`Reactions: AI live` vs `Reactions: built-in lines`).

## AI Behavior 2: Death-Aware Coach (Smart Hints)

- **What it does:** The game logs *why* you die in each level (`spikes`, `pit`, `fire`, `enemy`, `boss`, `projectile`). On your 2nd death in a level, then every 2nd death after that, or whenever you press `H`, the Elder (World 1) or the Crew (World 2) shows a short tip about that exact problem, e.g. repeated spike deaths get jump-timing advice.
- **How the AI is used:** `src/ai/hints.ts` sends the level name, level goal, death cause and counts to the model through `askLines`-style `ask()` and requests 3 tips. They are cached, so the next tips appear instantly and cost no extra request.
- **What the game guarantees:** Tips are sanitised (max 100 chars, no markup/emoji/blocked words, deduplicated) and checked against the level's abilities, so the coach never mentions a sword in a level without one, or the Gravity Gun outside World 2. The prompt lists only the controls the level really has.
- **Never blocks play:** The tip shows after the respawn animation. If the model has not answered within 1.8 s, a hand-written tip is used and the late AI answer is cached for next time. Requests are throttled (>= 8 s apart, 1 in flight) and failures trigger a 30 s+ back-off, so a dead gateway costs nothing.
- **Offline fallback:** `authoredHints()` has >= 2 hand-written tips for every cause and ability set. Pause menu shows `Coach tips: AI live` or `Coach tips: built-in`.
- **Setup:** same `.env.local` as Living Reactions above. No extra config.

## Verification

```bash
npm install
npm run check
```
