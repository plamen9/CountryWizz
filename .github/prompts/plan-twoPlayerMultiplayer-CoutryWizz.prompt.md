# Two-Player Multiplayer with Cloudflare Durable Objects

**TL;DR** — Add a Cloudflare Worker (TypeScript) with a Durable Object that owns per-room game state. Expose REST endpoints for room lifecycle (create/join/start/answer/state). Refactor the front-end to ES Modules, keep single-player intact behind a landing chooser, and add a multiplayer path with lobby, synchronized stopwatch, reveal-after-both-answered, live finish-gap bonus animation, and an animated winner popup with confetti. Static assets deploy via Cloudflare Pages; the Worker runs as a Pages Function or a separate Worker on the same domain.

---

## Phase 1 — Backend (Worker + Durable Object)

### 1. Scaffold the Worker project

- Create `worker/package.json` with `wrangler` as a dev dependency, TypeScript, and a `dev` / `deploy` script.
- Create `worker/tsconfig.json` targeting `esnext`, `@cloudflare/workers-types`.
- Create `worker/wrangler.toml` with:
  - `main = "src/index.ts"`, `compatibility_date = "2025-12-01"`
  - `[[durable_objects.bindings]]` binding name `ROOM_DO`, class `RoomDurableObject`
  - `[[migrations]]` for the DO
  - Route pattern covering `/api/*` on the Pages domain

### 2. Implement the router — `worker/src/index.ts`

- Default export with `fetch(request, env)` handler.
- Parse URL pathname; route to the appropriate DO stub via `env.ROOM_DO.idFromName(roomCode)`.
- Routes:

| Method | Path | Action |
|--------|------|--------|
| `POST` | `/api/rooms` | Create room |
| `POST` | `/api/rooms/:code/join` | Join room |
| `POST` | `/api/rooms/:code/start` | Host starts game |
| `POST` | `/api/rooms/:code/answer` | Submit answer |
| `GET`  | `/api/rooms/:code/state` | Poll state |

- CORS middleware: allow the Pages origin; `Content-Type: application/json`.

### 3. Implement the Durable Object — `worker/src/room.ts`

- Class `RoomDurableObject` with `state: DurableObjectState`.
- Internal state shape (stored in DO storage):
  ```
  roomCode, hostToken, questionCount,
  questions[]: {id, prompt, type, answer, options[4], image, imageFallback, imageAlt, country},
  players: Map<playerId, {name, joinedAt, isHost, token, answers[], finishedAt, score}>,
  status: 'lobby' | 'in_progress' | 'complete',
  startTime, createdAt,
  leaderId, leaderFinishAt, trailerFinishAt, finalBonus
  ```
- **Create** handler: generate 6-char alphanumeric `roomCode` (crypto random), UUID `hostToken`/`playerId`; accept `{name, questionCount, questions[]}` from host body; store; return `{roomCode, hostToken, playerId, playerToken, questions, questionCount}`.
- **Join** handler: validate room exists + status is `lobby` + only 1 player so far; generate `playerId`/`playerToken`; store player; return `{playerId, playerToken, questions, questionCount, status, players}`.
- **Start** handler: require `hostToken`; set `status = 'in_progress'`, `startTime = Date.now()`.
- **Answer** handler: require valid `playerToken`; body `{questionId, selectedOption}`; record answer with `submittedAt = Date.now()`; check correctness against stored question; update player score. Once both players have answered question N, mark it `revealed = true`. When a player answers their last question, set `finishedAt`; if first finisher → set `leaderId`, `leaderFinishAt`; if second → set `trailerFinishAt`, compute `finalBonus = Math.floor((trailerFinishAt - leaderFinishAt) / 10000)`, add to leader's score, set `status = 'complete'`.
- **State** response: return `{status, roomCode, players[{name, score, answeredCount, finished}], currentRevealedCount, questions (with revealed flag + both answers for revealed questions), timer: {startTime, serverNow: Date.now()}, leader: {id, finishAt}, liveBonus (computed, not stored), finalBonus, winner, config: {questionCount}}`.

### 4. Utility helpers — `worker/src/utils.ts`

- `generateRoomCode()` — 6 uppercase alphanumerics via `crypto.getRandomValues`.
- `generateToken()` — UUID-like via `crypto.randomUUID()`.
- `jsonResponse(data, status)`, `errorResponse(msg, status)`.

---

## Phase 2 — Front-end Refactoring & Module System

### 5. Convert `js/app.js` to an ES module entry point

- Add `type="module"` to the `<script>` tag in `index.html`.
- Extract the question-bank builder into `js/question-bank.js`: export `buildQuestionBank(countryData)`, `generateOptions(question, allCapitals, allCountries)`, `getDistractors(...)`, and the `shuffle` helper. The host will call `buildQuestionBank` with a `questionCount` limit and send the resulting trimmed payload to the DO.
- Keep all existing single-player logic inside `js/app.js` but convert internal functions to module scope (no more `DOMContentLoaded` wrapper needed for modules). Import from `question-bank.js`.
- Remove or ignore `js/quiz.js` (dead code).

### 6. Create multiplayer front-end modules under `js/multiplayer/`

| File | Responsibility |
|------|---------------|
| `js/multiplayer/api.js` | `createRoom(name, questionCount, questions)`, `joinRoom(name, code)`, `startGame(code)`, `submitAnswer(code, questionId, selectedOption)`, `pollState(code)`. Stores `playerToken`, `playerId`, `roomCode` in memory. All use `fetch()` with JSON body + token header. |
| `js/multiplayer/state.js` | Client-side state object: `{mode, roomCode, playerId, playerToken, isHost, status, players, questions, currentQuestionIndex, timer, leader, liveBonus, finalBonus, winner}`. Polling loop (`setInterval` 1 s) calling `pollState()` and diffing. Emits custom events (`room-updated`, `question-revealed`, `game-complete`) on `document`. |
| `js/multiplayer/ui.js` | DOM wiring: show/hide landing pane, lobby, in-game, and winner modal. Listens to custom events from `state.js`. Manages form submissions (create/join), start button, answer clicks, and "Next" navigation. |
| `js/multiplayer/renderer.js` | Pure render functions: `renderLobby(state)`, `renderScoreboard(state)`, `renderQuestion(question, state)`, `renderReveal(question, state)`, `renderWinnerModal(state)`. Uses server-supplied question data (not local bank) for display. |
| `js/multiplayer/timer.js` | Match stopwatch: `startStopwatch(startTime, serverNow)` — uses `requestAnimationFrame` to display HH:MM:SS derived from `Date.now() - startTime + drift`. Gap stopwatch: `startGapTimer(leaderFinishAt, serverNow)` — shows `+Xs lead` for the leader, triggers `+1` animation every 10 s threshold. |
| `js/multiplayer/fireworks.js` | Canvas-based confetti burst + trophy SVG overlay. Exported function `showWinnerPopup(winnerName, onClose)`: creates full-screen overlay, runs confetti for 5 s, auto-closes after 5 s or on click. |

---

## Phase 3 — HTML & CSS Updates

### 7. Update `index.html`

- Add a **landing chooser** section (visible on load): two cards — "Single Player" and "Multiplayer". Clicking "Single Player" hides the chooser and shows the existing quiz. Clicking "Multiplayer" shows the lobby.
- Add **lobby section** (`#mp-lobby`): name input, question count dropdown (10/20/30/40/50), "Create Room" button, OR "Join Room" form (name + room code input + "Join" button). Room code display pill. Player list (2 slots). "Start Game" button (visible to host only, enabled when 2 players present).
- Add **multiplayer game section** (`#mp-game`): two-column layout mirroring the screenshot — left panel = own question card, right panel = opponent status strip. Shared stopwatch at center top. Progress dots column (green = revealed, red = current, gray = upcoming) between the two panels. Per-player scoreboard with correct/incorrect/streak chips.
- Add **winner modal overlay** (`#winner-modal`): fixed full-screen, semi-transparent backdrop, centered card with trophy SVG, winner name, final scores with speed bonus breakdown, `<canvas id="fireworks-canvas">` behind the card.
- Add **gap timer display** near the scoreboard: `+Xs lead` chip and `Speed bonus: +N` chip with animation target.
- Load multiplayer scripts as `<script type="module">`: `js/multiplayer/api.js`, etc., or a single entry `js/multiplayer/main.js` that imports the rest.
- Keep existing single-player DOM intact; wrap it in a `#sp-game` container, hidden when multiplayer is active.

### 8. Update `css/style.css`

New class groups:

| Section | Classes | Description |
|---------|---------|-------------|
| Landing | `.landing-chooser`, `.mode-card`, `.mode-card:hover` | Two large clickable cards, centered grid |
| Lobby | `.mp-lobby`, `.room-code-pill`, `.player-slot`, `.player-slot--empty`, `.player-slot--filled`, `.start-btn` | Room code in a big monospace pill; two player slot cards |
| Game layout | `.mp-game`, `.mp-columns` (grid: 1fr auto 1fr), `.mp-player-panel`, `.mp-progress-dots`, `.mp-dot`, `.mp-dot--revealed`, `.mp-dot--current`, `.mp-dot--pending` | Two side-by-side question cards with dots column in between |
| Stopwatch | `.mp-stopwatch` | Centered, monospace, large font |
| Opponent strip | `.mp-opponent-strip`, `.mp-opponent-status` | Shows opponent name + answered count + score |
| Gap timer | `.mp-gap-timer`, `.mp-bonus-chip`, `.mp-bonus-animation` | Float-up `+1` with `@keyframes bonusFloat` (translateY -40px, opacity 0 over 800ms) |
| Winner modal | `.winner-overlay`, `.winner-card`, `.winner-trophy`, `.winner-scores`, `.winner-bonus-line`, `#fireworks-canvas` | Fixed overlay, z-index 1000, centered card with scale-in animation |
| Answer reveal | `.mp-reveal-banner`, `.mp-answer--correct`, `.mp-answer--incorrect` | Shown after both players answer; shows both players' choices |

---

## Phase 4 — Game Flow Integration

### 9. Landing chooser wiring

- On page load, show `.landing-chooser` only. Hide `#sp-game` and `#mp-lobby`.
- "Single Player" click → hide chooser, show `#sp-game`, run existing `startQuiz()`.
- "Multiplayer" click → hide chooser, show `#mp-lobby`.

### 10. Multiplayer create flow

- Host enters name, selects question count, clicks "Create Room".
- Client calls `buildQuestionBank(countryDataset)`, slices to `questionCount`, trims each question to `{id (index), prompt, type, answer, options (pre-generated 4), image, imageFallback, imageAlt, country}`.
- `POST /api/rooms` with `{name, questionCount, questions}`.
- On success: store tokens in `state.js`, show room code pill, show "Waiting for opponent..." in second player slot.

### 11. Multiplayer join flow

- Guest enters name + room code, clicks "Join".
- `POST /api/rooms/:code/join` with `{name}`.
- On success: store tokens, show lobby with both player names. Start polling.

### 12. Start flow

- Host clicks "Start Game" → `POST /api/rooms/:code/start`.
- Polling picks up `status = 'in_progress'` + `startTime` → transition both clients from lobby to game view, start stopwatch.

### 13. Question rendering

- Client uses `state.questions[currentQuestionIndex]` (server-supplied, identical for both).
- Render image, prompt, 4 option buttons.
- On answer click → `POST /api/rooms/:code/answer` with `{questionId, selectedOption}`. Immediately disable buttons, show "Waiting for opponent…" overlay if the other hasn't answered yet.
- Polling detects `revealed = true` on that question → show reveal banner (both players' answers, correct/incorrect indicators), enable "Next" button.
- "Next" increments local `currentQuestionIndex`.

### 14. Finish & gap timer

- When a player answers their last question, the server sets `leaderFinishAt` (first finisher) or `trailerFinishAt` (second).
- Client detects `leaderFinishAt` set but game not complete → starts gap stopwatch derived from `serverNow - leaderFinishAt`. Tracks `lastShownBonusCount`; when `liveBonus` (from poll) exceeds it, fires `+1 speed bonus` float-up animation near the leader's score chip.
- When second player finishes → poll returns `status = 'complete'`, `finalBonus`, `winner`. Stop gap timer. Update scores to server-provided finals. Trigger winner popup.

### 15. Winner popup

- `showWinnerPopup(winnerName, scores, finalBonus)` from `js/multiplayer/fireworks.js`.
- Full-screen overlay with semi-transparent backdrop.
- Trophy SVG asset — create `assets/images/trophy.svg` (simple gold trophy icon).
- Canvas confetti: random colored rectangles/circles launched from bottom center, decaying over 5 s.
- Show winner name, both scores (base + bonus breakdown).
- Close on click or after 5 s timeout → return to lobby or show "Play Again" button.

---

## Phase 5 — Deployment

### 16. Cloudflare Pages + Worker integration

- Option A (recommended): Deploy the Worker separately with a route on the same domain (`example.com/api/*`). `wrangler.toml` route config handles this.
- Option B: Use Cloudflare Pages Functions — move Worker code into `functions/api/` directory structure. Pages auto-deploys these as Workers on the same domain.
- Ensure `wrangler.toml` or Pages config has the DO migration and binding.
- Static assets (HTML/CSS/JS/images) deployed by Pages from root.

### 17. Local dev setup

- `cd worker && npm install && npx wrangler dev` — runs Worker on `http://127.0.0.1:8787`.
- Front-end API base URL: configurable in `js/multiplayer/api.js` — defaults to same origin (`/api`), overridable to `http://127.0.0.1:8787/api` for local dev via a constant or URL param.

---

## Verification

1. **Unit/integration testing** — Use Wrangler's `unstable_dev()` or Miniflare to spin up the DO locally. Script a room lifecycle: create → join → start → answer all questions → verify state at each step.
2. **Auth guards** — Test wrong room code (404), >2 players (409), non-host start (403), answer after completion (400).
3. **Consistency** — Both clients see identical question order and options; reveal only after both answered.
4. **Scoring** — Correct/incorrect tallies match; bonus `= floor(gap / 10)` applied only to the leader; tie → 0 bonus.
5. **Bonus animation** — Gap timer counts up; `+1` animation fires at 10 s, 20 s, …; stops when trailer finishes.
6. **Winner modal** — Triggers for both players (showing winner); confetti runs 5 s; modal closes on click.
7. **Single-player regression** — Choosing "Single Player" from landing runs original flow unchanged; no network calls.
8. **Manual browser test** — Open two browser tabs, create + join, play through, verify stopwatch sync within ~2 s drift.

---

## Decisions (Locked In)

- **TypeScript** for Worker
- **ES Modules** for front-end, existing `app.js` refactored to module
- **Question count**: host chooses from 10/20/30/40/50 dropdown
- **Cloudflare Pages** for hosting, Worker on same domain
- **Polling at 1 s** rather than WebSockets — simpler, sufficient for 2-player turn-based
- **Questions generated on client** by host, sent to server at room creation — avoids needing `countries.json` on the Worker
- **Dead code** `js/quiz.js` will be removed
- **No per-question timer** — match-level stopwatch only
- **Tie handling** — no bonus, declared a tie in winner modal
- **Exactly two players** per room (host + one guest)
- **Answers revealed only** after both players submit for that question
- **Bonus formula**: earlier finisher gets `floor((laterFinish - earlierFinish) / 10000)` extra points; tie → no bonus
