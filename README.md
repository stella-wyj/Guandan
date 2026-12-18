# 掼蛋 Guandan - Multiplayer Card Game

An online, multiplayer card game! Inspired by one of the few card games we play during family reunions &lt;3

PLAY IT LIVE AT: https://guandan-kvyi.onrender.com/

## Features
- Real-time 4-player multiplayer via WebSockets
- Guandan rules including:
  - All 7 combination types (singles, pairs, triples, full houses, straights, tubes, plates)
  - All 9 bomb types (quadruples through decuples, straight flushes, four-joker)
  - Wild cards (level cards in hearts)
  - Level progression system (2 through Ace)
  - Win conditions and scoring

## Run locally

Use Node 22.12+ and run `npm run install:all`, then `npm run build` and `npm start`.
Open http://localhost:3001. For friends on your Wi-Fi, open the same port using
your computer's LAN address **before** copying an invite. For remote play, host
the app on one Node server with WebSocket support. Rooms reset on server restart.

For development, run `npm run dev` and open the Vite URL. Run `npm test` for game and multiplayer checks.

## How to Play

1. **Create a room** and share the invite link or six-character code.
2. **Join** with a name and choose an open seat.
3. **The host starts** with four people or fills open seats with local bots.
4. **Teams**: Seats 1 & 3 vs Seats 2 & 4 (partners sit opposite)

Refresh in the same tab to recover a dropped seat within 45 seconds. After that,
your seat opens in the lobby or a bot takes over in play. Leaving explicitly
releases the seat immediately. If the host leaves, another player gets control.

### Basic Rules
- Play cards in combinations (singles, pairs, triples, straights, etc.)
- Higher combinations of the same type beat lower ones
- Bombs beat all non-bombs; higher bombs beat lower ones
- First player out wins for their team. Their partner's placement sets the promotion.
- Win type (1-2, 1-3, 1-4) determines level advancement
- Win 1-2 or 1-3 while playing on your team's Ace level to win the game.

### Wild Cards
- The two heart cards of the current level are wild
- They can substitute for any non-joker card
- Wilds are assigned automatically. Use Hint to select a suggested play.

## Known Limitations / Future Improvements
- Tribute system (card exchange between hands) is simplified
- No spectator mode
- Sound effects not included
