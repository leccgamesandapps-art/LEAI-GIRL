# Moopy Playground — Living AI Simulation

A fully playable browser-based 3D simulation game inspired by the spirit of the Moopy Project Carousel.

Multiple independent AI characters live in a shared playground. Each has its own personality, emotions, memory, goals, relationships, and decision-making cycle. They explore, rest, play, talk to each other, form affinities, and react to the player.

## How to Run

1. Open the folder in any static server, or simply:
   ```bash
   cd moopy-playground
   python3 -m http.server 8765
   ```
2. Visit `http://localhost:8765` in a modern browser (Chrome / Edge / Firefox recommended).

Or open `index.html` directly if your browser allows ES modules from file:// (some do not — use a local server if needed).

## Controls

| Key / Action       | Effect                          |
|--------------------|---------------------------------|
| Click canvas       | Capture mouse (pointer lock)    |
| WASD               | Move around                     |
| Mouse              | Look around                     |
| Shift              | Sprint                          |
| E                  | Talk to nearby AI               |
| I                  | Inspect nearest / selected AI   |
| Esc                | Release mouse / close dialogue  |

## Features Implemented

- **3D Playground** with trees, rocks, bench, ball, toy box, platforms
- **Day / Night cycle** that changes lighting and sky
- **Independent AI Agents** (3–8 configurable)
  - Unique personality, likes/dislikes, speech style, color
  - Emotion system (happiness, curiosity, friendship, etc.)
  - Memory store with importance weighting
  - Goals and autonomous decision cycle (observe → recall → evaluate → decide → act)
  - Relationships / affinity between AIs
  - AI-to-AI conversations that update memory and affinity
- **Player interaction** — approach, talk with choice prompts, observe
- **Inspection panel** — personality, emotion, activity, goal, relationships, memories, recent decisions
- **Activity log** of what the AIs are doing
- **Save / Load** via localStorage (identities, memories, relationships persist)
- **Settings** — number of agents, decision speed, optional API key field (for future LLM)

## Architecture Notes

- Three.js for rendering
- Each `Agent` is a self-contained brain (see `src/agent.js`)
- Local rule-based conversation + decision making (works offline)
- Optional API key field is present for future Grok / OpenAI integration; currently the local brain is always used
- Modular enough to expand with more complex LLM reasoning later

## Known Limitations / Future Ideas

- Characters use simple geometric chibi meshes (no external models)
- Conversations are template + personality driven (not full LLM yet)
- No physics collisions between agents (they can overlap)
- Sound is prepared in settings but not yet wired to audio files
- Can be extended with actual LLM calls when an API key is provided

Enjoy watching the little AIs live their virtual lives.
