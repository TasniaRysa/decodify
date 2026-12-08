# Decodify: Ashes of the Village & Journey Beyond the Stars

Decodify is a five-level, 2D platform game built with Phaser 3 and TypeScript. Play as a girl in a pink dress: escape a dragon attack, cross the village and outer space, defeat two bosses, and collect five hidden diamonds to restore your home.

## Get started

### Requirements

- Node.js `22.12` or newer
- npm

### Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

### Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Type-check and create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run validate` | Validate authored level data |
| `npm run check` | Run the project submission checks |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run browser end-to-end tests |

## The game

The opening cinematic shows the dragon attack and introduces the protagonist. Gameplay then takes place across two worlds and five levels:

| Level | World | Main challenge |
| --- | --- | --- |
| **1-1: Ashes of Home** | Burning Village | Learn to jump and stomp Purple Dragons; find the hidden diamond. |
| **1-2: Crimson Skies** | Burning Village | Use the sword against dragons, including Red Dragons that require sword hits. |
| **1-3: Village Square Boss** | Burning Village | Defeat the Dragon Boss with the sword, then use the rocket shop to reach space. |
| **2-1: Void Drift** | Outer Space | Aim the Gravity Gun to throw Space Rocks at Void Drones and reach the portal. |
| **2-2: Volcano-man's Core** | Outer Space | Defeat Volcano-man with eight Space Rock hits while dodging magma and drones. |

Collect all five diamonds—one in each level—to earn the Perfect Restore ending. Finish with missing diamonds for the Quest Incomplete ending, which identifies the levels that still need exploring.

## Controls

| Action | Controls | Details |
| --- | --- | --- |
| Move | `A` / `D` or `←` / `→` | Also moves through level selection. |
| Jump | `Space`, `Z`, `W`, or `↑` | Hold for a higher jump; stomp Purple Dragons. |
| Drop through a one-way platform | `S` or `↓` | |
| Sword | `X` or `J` | Levels 1-2 and 1-3. Swings in both directions. |
| Gravity Gun | `C` or `K` | Levels 2-1 and 2-2. Hold a direction while firing to aim. |
| Aim vertically without jumping | Numpad `8` / `2` | Combine with left or right to aim diagonally. |
| Ask for a coach tip | `H` | Requests a tip based on the current level and death history. |
| Mute / unmute | `M` | Remembers the setting. |
| Pause | `Esc` or `P` | While paused, `Q` returns to level selection. |
| Restart | `R` | Restarts the current level and clears its checkpoint. |
| Physics tuning panel | `` ` `` or `~` | For development and level tuning. |
| Unlock levels | `U` | Level selection shortcut for judges and development. |

### Gravity Gun aiming

Press `C` or `K` while holding a direction. Left/right throws horizontally, up/down throws vertically, and a horizontal plus vertical direction throws diagonally. `Numpad 8` and `Numpad 2` let you aim straight up or down without jumping. The gun pulls the nearest ready Space Rock within range. Rocks return to their anchors after three seconds.

## Runtime AI features

The game has two optional AI features. Both use authored fallback content, so the game remains playable if there is no AI gateway.

### Living Reactions

At level start and after every third death in a level, the game can request fresh NPC reactions and Dragon taunts. Replies are filtered, limited in length, and throttled. NPCs and the Dragon continue to use built-in lines if the request fails.

### Death-aware coach

The Elder or space Crew can provide tips based on the player's level and common death causes. Tips are available with `H` and are also offered after repeated deaths. The game does not wait for the model: it shows a written tip when a response is unavailable or slow.

### Configure an AI endpoint

The AI client supports OpenAI-compatible chat-completion APIs. To use the default local Vite proxy, copy `.env.example` to `.env.local` and set the endpoint, model, and key for your gateway:

```dotenv
VITE_AI_BASE_URL=/llm/v1
VITE_AI_API_KEY=your-key
VITE_AI_MODEL=auto
FREELLMAPI_URL=http://localhost:3001
```

Keep `.env.local` and API keys out of version control. The default project configuration targets a local gateway at `localhost:3001`; this repository does not include gateway credentials or a running model. The Pause screen reports whether reactions and coach tips have received live AI responses or are using authored content.

## Project structure

```text
src/
  ai/          AI client, authored dialogue, reactions, and coach hints
  config/      Game dimensions, physics, and visual themes
  content/     Player and entity registration
  core/        Textures, animations, backgrounds, and shared utilities
  entities/    Player, enemies, bosses, items, and platforms
  levels/      The five authored level maps and world registry
  scenes/      Title, intro, gameplay, HUD, menus, and endings
  systems/     Input, progression, save data, health, audio, and levels
  ui/          Buttons and touch controls
docs/          Level format, tuning, characters, assets, and AI guides
public/        Public assets and audio asset notes
tests/         Unit and browser test suites
```

## Technology and credits

- **Engine:** Phaser 3.90, TypeScript, and Vite.
- **Visuals:** Game sprites, tiles, effects, and cinematic artwork are drawn or generated in code; see `src/core/textures.ts` and `src/scenes/IntroScene.ts`.
- **Audio:** Sound effects and music are synthesized with the Web Audio API. Intro narration uses browser speech synthesis where available, with captions as fallback.
- **AI-assisted development:** OpenAI Codex assisted with code and documentation work in this project, including the intro presentation and eight-direction Gravity Gun aiming.
- **Runtime AI:** The optional dialogue and coach features use whichever model is configured behind the OpenAI-compatible endpoint. No specific model or provider is bundled with the game.

For contributor guidance, see `docs/EXTENDING.md`, `docs/LEVEL_FORMAT.md`, `docs/CHARACTERS.md`, `docs/TUNING.md`, and `docs/AI.md`.
