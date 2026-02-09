# CountryWizz Quick Reference

## Local Development Commands

### Start Everything

```bash
# Terminal 1: Start Worker
cd worker
npx wrangler dev --config wrangler.jsonc

# Terminal 2: Serve Frontend
python3 -m http.server 8080

# Open browser to http://localhost:8080
```

### Worker Commands

```bash
# Install dependencies
cd worker
npm install

# Run locally
npx wrangler dev --config wrangler.jsonc

# Deploy to production
npx wrangler deploy --config wrangler.jsonc

# View logs (production)
npx wrangler tail countrywizz-api

# TypeScript check
npx tsc --noEmit
```

### Frontend Commands

```bash
# Serve locally (from project root)
python3 -m http.server 8080

# Or use Node.js http-server
npx http-server -p 8080

# Deploy to Cloudflare Pages (CLI)
npx wrangler pages deploy . --project-name=countrywizz
```

## API Endpoints

### Create Room
```bash
POST /api/rooms
Content-Type: application/json

{
  "name": "PlayerName",
  "questionCount": 10,
  "questions": [...]  # Pre-generated questions with options
}

→ Returns: { roomCode, hostToken, playerId, playerToken, questions, questionCount }
```

### Join Room
```bash
POST /api/rooms/:code/join
Content-Type: application/json

{
  "name": "GuestName"
}

→ Returns: { playerId, playerToken, questions, questionCount, status, players }
```

### Start Game (Host Only)
```bash
POST /api/rooms/:code/start
Authorization: Bearer <hostToken>

→ Returns: { status: "in_progress", startTime }
```

### Submit Answer
```bash
POST /api/rooms/:code/answer
Authorization: Bearer <playerToken>
Content-Type: application/json

{
  "questionId": 0,
  "selectedOption": "Brazil"
}

→ Returns: { accepted, isCorrect, revealed, score, answeredCount }
```

### Get Room State (Polling)
```bash
GET /api/rooms/:code/state
Authorization: Bearer <playerToken or hostToken>

→ Returns: {
  status: "lobby" | "in_progress" | "complete",
  roomCode,
  players: [{ id, name, isHost, score, answeredCount, finished, finishedAt }],
  questions: [{ id, prompt, type, options, image, revealed, answer?, playerAnswers? }],
  timer: { startTime, serverNow },
  leader: { id, finishAt } | null,
  liveBonus: number,
  finalBonus: number,
  winner: { id, name } | { tie: true } | null,
  config: { questionCount }
}
```

## Testing Multiplayer

### Two Browser Windows
1. Window 1: Create room → note code
2. Window 2: Join room with code
3. Window 1: Start game
4. Both: Answer questions

### Browser + curl
```bash
# Create room (in browser)
# Copy room code from UI (e.g., ABC123)

# Join as second player
curl -X POST http://localhost:8787/api/rooms/ABC123/join \
  -H 'Content-Type: application/json' \
  -d '{"name":"TestBot"}'

# Save playerToken from response

# Answer question
curl -X POST http://localhost:8787/api/rooms/ABC123/answer \
  -H 'Authorization: Bearer <playerToken>' \
  -H 'Content-Type: application/json' \
  -d '{"questionId":0,"selectedOption":"Brazil"}'
```

## Troubleshooting

### Worker won't start
```bash
# Kill existing process on port 8787
lsof -ti:8787 | xargs kill -9

# Restart
npx wrangler dev --config wrangler.jsonc
```

### Frontend can't reach API
```bash
# Check CORS in browser console
# Ensure Worker is running on localhost:8787
# Check window.COUNTRYWIZZ_API_BASE in browser console:
console.log(window.COUNTRYWIZZ_API_BASE)  // Should be http://localhost:8787/api for local dev
```

### TypeScript errors
```bash
cd worker
npm install  # Ensure @cloudflare/workers-types is installed
npx tsc --noEmit  # Check for errors
```

### Deploy fails
```bash
# Login to Cloudflare
wrangler login

# Check account/zone
wrangler whoami

# Deploy with verbose logging
npx wrangler deploy --config wrangler.jsonc --verbose
```

## File Locations

| What | Path |
|------|------|
| API routes | `worker/src/index.ts` |
| Room logic | `worker/src/room.ts` |
| CORS config | `worker/src/utils.ts` |
| Worker config | `worker/wrangler.jsonc` |
| Frontend entry | `index.html` |
| Single-player | `js/app.js` |
| Multiplayer UI | `js/multiplayer/ui.js` |
| API client | `js/multiplayer/api.js` |
| Polling | `js/multiplayer/state.js` |
| Styles | `css/style.css` |
| Country data | `data/countries.json` |

## Common Issues

**Multiplayer not working locally?**
- Ensure Worker is running on port 8787
- Ensure frontend is served on port 8080
- Check browser console for CORS errors

**Answers not revealing?**
- Check that both players answered the same questionId
- Verify polling is working (Network tab → see repeated /state calls)

**Scoreboard showing wrong numbers?**
- Incorrect count should be `answeredCount - score`
- Check `js/multiplayer/renderer.js` line ~59

**Deploy failed?**
- Run `wrangler login` first
- Ensure you're in the `worker/` directory
- Check `wrangler.jsonc` syntax is valid JSON

## Performance Tips

- **Worker**: Each room is a Durable Object, auto-scales independently
- **Frontend**: Polling interval is 1 second (configurable in `state.js`)
- **Assets**: Flags/images are SVG (tiny), served from static hosting
- **Production**: Use Cloudflare CDN for both Pages and Worker (global edge)

## Security Notes

- Room codes are 6 characters (281 trillion combos), collision-resistant
- Player auth uses UUIDs (cryptographically random)
- Host token separate from player token (only host can start)
- No player can see other player's token
- CORS configured to allow only your frontend origin
- No sensitive data stored (just game state)

## Cost Estimates (Cloudflare Free Tier)

- Worker: 100,000 requests/day FREE
- Durable Objects: 1M reads/month FREE
- Pages: Unlimited static requests FREE
- Bandwidth: 100 GB/month FREE

Typical 10-question game = ~15 API calls (1 create, 1 join, 1 start, 10 answers, 2 state polls).

**1,000 games/day = ~15,000 requests** → well within free tier.
