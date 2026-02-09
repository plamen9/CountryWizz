# CountryWizz

CountryWizz is a web-based quiz game that tests your knowledge of world countries, their capitals, flags, and airlines. The game is designed to be interactive and educational, providing users with a fun way to learn about geography.

## Features

- **Single Player Mode**: Practice solo with unlimited questions
- **Two-Player Multiplayer**: Challenge a friend in real-time with synchronized gameplay
  - Create or join rooms with 6-character codes
  - Choose question count (10, 20, 30, 40, or 50)
  - Shared stopwatch timer
  - Answers revealed only after both players respond
  - Live finish-gap bonus timer with animated +1 increments
  - Winner popup with confetti animation
- **Flashcard Quiz**: Guess the country based on its capital, flag, or airline
- **Interactive World Map**: The map starts grayed out and becomes colorful as users answer questions correctly (single-player only)
- **Responsive Design**: Works on desktop and mobile devices
- **Offline Asset Pack**: Local SVG placeholders for flags, airline logos, capital skylines

## Project Structure

```
CountryWizz
├── css
│   └── style.css           # Styles for the application (includes multiplayer UI)
├── assets
│   └── images              # Offline SVGs for flags, airlines, capitals, map, and icons
│       ├── flags/
│       ├── capitals/
│       ├── airlines/
│       ├── map/
│       └── trophy.svg      # Winner trophy icon
├── data
│   └── countries.json      # JSON data for countries, capitals, flags, and airlines
├── js
│   ├── app.js              # Main app initialization and single-player logic
│   ├── question-bank.js    # Shared question generation (single & multiplayer)
│   ├── lib/
│   │   ├── d3.min.js       # D3.js for world map (single-player)
│   │   └── topojson.min.js # TopoJSON for world map
│   └── multiplayer/        # Multiplayer-specific modules
│       ├── ui.js           # UI orchestrator
│       ├── api.js          # Fetch helpers & token storage
│       ├── state.js        # Polling loop & custom events
│       ├── timer.js        # Stopwatch & gap timer
│       ├── renderer.js     # Pure render functions
│       └── fireworks.js    # Winner popup with confetti
├── worker/                 # Cloudflare Worker backend (multiplayer)
│   ├── src/
│   │   ├── index.ts        # Worker entry point & router
│   │   ├── room.ts         # Durable Object for game state
│   │   └── utils.ts        # CORS, token generation
│   ├── package.json        # Worker dependencies
│   ├── tsconfig.json       # TypeScript config
│   └── wrangler.jsonc      # Cloudflare Worker config
├── scripts/
│   └── python/             # Helper scripts for asset management
├── index.html              # Main HTML with landing chooser, lobby, and game UI
├── README.md               # This file
└── DEPLOYMENT.md           # Deployment guide (local & production)
```

## Quick Start

### Single-Player (No Setup Required)

1. **Clone the Repository**: Download or clone the CountryWizz project to your local machine.
2. **Open index.html**: Open the `index.html` file in your web browser.
3. **Play the Game**: Click "Single Player" and start answering questions!

Single-player mode works completely offline with no backend required.
### Multiplayer Setup

Multiplayer requires both the frontend and a Cloudflare Worker backend.

**For local development:**
1. Install Worker dependencies: `cd worker && npm install`
2. Run the Worker: `npx wrangler dev --config wrangler.jsonc`
3. Serve the frontend: `python3 -m http.server 8080` (from project root)
4. Open `http://localhost:8080` in your browser

**For production deployment:**

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for complete instructions on:
- Running locally with hot reload
- Deploying the Worker to Cloudflare
- Deploying the frontend to Cloudflare Pages
- Configuring environment variables
- Troubleshooting common issues

## Technology Stack

### Frontend
- **Vanilla JavaScript** with ES Modules (no framework)
- **D3.js** for world map visualization (single-player)
- **CSS3** with custom animations and transitions
- **HTML5** with semantic markup

### Backend (Multiplayer)
- **Cloudflare Workers** for serverless API endpoints
- **Durable Objects** for stateful room management
- **TypeScript** for type-safe backend code
- **REST API** with 1-second polling for state updates

### Architecture
- **Client-side rendering**: All UI rendered in JavaScript
- **Polling-based sync**: Frontend polls `/api/rooms/:code/state` every second
- **Event-driven UI**: Custom events (`game-started`, `question-revealed`, etc.) trigger UI updates
- **Token-based auth**: UUID tokens for player identification
- **CORS-enabled**: Worker configured for cross-origin requests

## How Multiplayer Works

1. **Room Creation**: Host selects question count (10-50), generates questions client-side, creates room via `POST /api/rooms`
2. **Joining**: Guest joins via 6-character room code (`POST /api/rooms/:code/join`)
3. **Lobby**: Both players see each other in real-time via polling. Host can start when ready.
4. **Synchronized Timer**: Shared stopwatch starts when host clicks "Start Game"
5. **Question Flow**:
   - Both players see the same question with the same 4 options
   - Each player submits their answer independently
   - **Answers are hidden** until both players respond
   - When both answer, the reveal shows who was correct
   - Players click "Next Question" to advance
6. **Finish Detection**:
   - When a player answers all questions, they're marked as finished
   - A **gap timer** starts for the trailing player
   - Every 10 seconds = +1 bonus point for the leader
   - Animated "+1 ⚡" floats up on the live bonus chip
7. **Winner Popup**: When both finish, confetti animation + trophy + final scores

### Asset Notes

- All imagery is stored in `assets/images`. Each flag, airline, and capital illustration uses lightweight SVGs generated specifically for this app, so no external downloads are required.
- `data/countries.json` references these assets via relative paths (`assets/images/...`). If you add a new country, create the accompanying SVGs (or drop in photos) and update the JSON entry with the new file paths.
- Two world map states exist: `world-map-gray.svg` for the locked state and `world-map-color.svg` for the unlocked state. The script swaps between them as players answer correctly.

### Refreshing capital landmark photos

Real-world skyline/landmark photos for every capital are bundled under `assets/images/capitals`. If you ever want to refresh or expand that collection, run the helper script:

```bash
python3 scripts/python/update_capital_landmarks.py --overwrite
```

The script calls the public Wikipedia REST API (with a polite user agent and throttling) and saves the resulting photos into the paths referenced by `data/countries.json`. Feel free to pass `--limit N` while testing.
If you encounter SSL errors, install the [`certifi`](https://pypi.org/project/certifi/) package so the downloader can reuse a modern CA bundle.

Useful flags:

- `--max-width 960` (default) keeps the saved JPEGs capped at that width so they stay lightweight. Set it lower (e.g., `--max-width 800`) if you want even smaller files, or `--max-width 0` to preserve original resolutions.
- `--overwrite` is essential when you change the width cap—re-running with this flag will replace existing multi-megabyte photos with the newly optimized versions.

### Refreshing airline logos

Airline logos live under `assets/images/airlines`. To download or refresh those SVGs/photos from Wikimedia Commons, run:

```bash
python3 scripts/python/update_airline_logos.py --overwrite
```

This script reuses the curated airline list, guesses the best Wikimedia logo for each carrier, and stores it locally (throttled with a friendly User-Agent). After fetching new logos, update `data/countries.json` so each airline points at the freshly downloaded files:

```bash
python3 scripts/python/update_airline_assets.py
```

As with the capital downloader, installing [`certifi`](https://pypi.org/project/certifi/) avoids SSL trust issues.

## Contributing

Feel free to contribute to the project by submitting issues or pull requests. Your feedback and suggestions are welcome!

## License

This project is open-source and available under the MIT License.