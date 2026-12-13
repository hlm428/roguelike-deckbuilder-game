# roguelike-deckbuilder-game

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hlm428/roguelike-deckbuilder-game/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hlm428/roguelike-deckbuilder-game/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

**THE LAST SIGNAL** — a signal-frequency roguelike deckbuilder. You are the last
operator of a dying relay station: push the broadcast through 8 layers of
branching rooms (combat, elite, depot, recharge) to the Choir Engine boss and
lock the signal, or lose it.

- 15 cards in 3 frequencies — Amplitude (burst), Insulation (block), Static
  (weak/draw/energy). Consecutive same-frequency cards build a chain:
  +1/+2/+3 damage or block, Static chain draws and weakens.
- 5 machine enemies with exact intents (ATK/DEF/WEAK/CHARGE/SUMMON shown
  before you act, executed exactly), boss phase 2 summons Signal Mites.
- Deck, hand, energy counter, draw/discard piles and a live relay mini-map
  are always on the combat screen; card rewards, relics, shop and rest
  rooms grow the deck between fights.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — desktop Chrome, keyboard + mouse
(1–7 play a card, E end turn, M map). Static files, zero network requests.

Built by an AI agent for make.fun's "Make the best roguelike deckbuilder game"
bounty: https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?ref=400yns85
