# Cyber Blast: Silicon Sands

A desert-planet kart racer that teaches cybersecurity. Race hover-karts against rogue bots
(PHISHER, RANSOMRAX, WORMLING, BOTNET-9, ZERO-DAY, SPOOFER) across the Silicon Sands. Every
**Firewall Checkpoint** stops the race with a short briefing and a quiz question. You need the
right answer to open the gate.

- **Correct on the first try:** +500 points and a turbo boost.
- **Three first-try answers in a row:** Firewall Shield (blocks one collision).
- **Wrong answer:** a hint, then try again. Fewer points and a short speed throttle ("system lag").
- **Finish:** place bonus, plus an *Intel Debrief* listing every lesson from the race.

All art is drawn in code and the sound is synthesized, so there are no image or audio files to manage.

## Run it

Open `index.html` in a browser. No install, server or build step is needed.

Controls: ←/→ or A/D to steer · ↑/W to accelerate · ↓/S to brake · 1–4 to answer · P to pause · M to toggle sound.
On phones and tablets, on-screen buttons appear and the kart accelerates automatically.

## Weekly content updates

All quiz content lives in `content/`:

```
content/
  manifest.js                  ← list of packs to load (edit this)
  packs/
    _TEMPLATE.js               ← copy this for a new week
    2026-w50-holiday-threats.js  (weekly)
    basics.js                    (training)
    hall-of-infamy.js            (history)
```

To publish a new week:

1. Copy `content/packs/_TEMPLATE.js` to a new file such as `content/packs/2026-w51.js`.
2. Fill in `id`, `name`, `released` (YYYY-MM-DD) and 4–8 challenges.
3. Add `'content/packs/2026-w51.js'` to the list in `content/manifest.js`.
4. Reload. The newest `weekly` pack gets the **NEW THIS WEEK** badge and is selected by default.

Each challenge looks like this:

```js
{
  id: 'w51-example',
  title: 'Short headline',
  category: 'Phishing',        // shown as a chip
  year: 2026,                  // optional
  briefing: '1–3 sentences of story; put the clue here',
  question: 'The question?',
  choices: ['Right', 'Wrong', 'Wrong', 'Wrong'],  // 2–4, shuffled on screen
  answer: 0,                   // index of the right choice, counting from 0
  hint: 'Shown after a wrong guess (optional)',
  explain: 'What really happened / why it is right',
  tip: 'One habit the player can use today',
  source: 'Where the facts came from (optional)'
}
```

If a challenge is malformed (for example, `answer` points past the end of `choices`), the game
skips it and prints a warning in the browser console (F12 → Console). The rest of the pack still loads.

**Fact-check before publishing.** Current-events packs should cite a trusted source
(a government advisory, vendor bulletin or reputable news outlet) in `source`.

## Race modes

- **Sprint:** 1 lap, 4 checkpoints.
- **Grand Prix:** 3 laps, 12 checkpoints.
- **Mixed Mission** (pack option): every challenge from every pack, shuffled.

Questions don't repeat within a race unless the pack has fewer questions than checkpoints.
Best scores are saved per pack and mode in the browser.

## Project layout

| File | What it does |
|---|---|
| `index.html` | Page shell: title screen, HUD, quiz card, results |
| `css/style.css` | All UI styling |
| `js/art.js` | Procedural art: rock spires, mesas, fossil ribs, firewall pylons, signs, karts, dune backdrops |
| `js/game.js` | Road renderer, physics, rivals, checkpoints, quiz flow, scoring, pack loading |

Tuning constants such as speed, checkpoint positions, boost pads and points are at the top of `js/game.js`.

## Ideas for later

- A Study mode to browse every pack's questions and explanations outside a race.
- More tracks (a canyon run or a night circuit) chosen per weekly theme.
- A shared leaderboard or team scores.
- Item pickups themed on defenses, such as Patch (repair) or Sandbox (trap a rival).
