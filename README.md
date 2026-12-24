# Cyber Blast 2.0: Neon Grid

A cinematic 3D street racer that teaches cybersecurity. Race hover cars through a neon coastal city
at night against rogue bots (PHISHER, RANSOMRAX, WORMLING, BOTNET-9, ZERO-DAY, SPOOFER). Every
**Firewall Checkpoint** stops the race with a terminal-style briefing and a quiz question. You need
the right answer to open the gate.

- **Correct on the first try:** +500 points and a turbo boost.
- **Three first-try answers in a row:** Firewall Shield (blocks one collision).
- **Wrong answer:** a hint, then try again. Fewer points and a short speed throttle ("system lag").
- **Finish:** place bonus, plus an *Intel Debrief* listing every lesson from the race.

## Hacker visions

Press **V** (or the VISION button on mobile) to cycle views. Hacker visions drain the HACK meter,
which recharges in Cinematic view.

- **Cinematic:** the city as everyone sees it, with rain, bloom and film grading.
- **Anon Vision:** green code-rain wireframe. Reveals hidden data shards worth +100 each.
- **Defcon Vision:** thermal threat map. Tags every rival with its attack type and enlarges the radar.
  The HUD's DEFCON level (5 → 1) rises as threats get ahead of you.

## Editions

| Page | Edition |
|---|---|
| `index.html` | Web edition: higher detail, rain, antialiasing. Phones are redirected to mobile (add `?web` to stay). |
| `mobile.html` | Mobile edition: lighter city, drag-to-steer, auto-accelerate, VISION and BRAKE buttons. |
| `trail/` | *Byte Trail*: a road-trip adventure across America (works on desktop and phones). |
| `office/` | *Insider Access*: walk a virtual office during an authorized physical and social engineering assessment. |
| `ctf/` | *CTF-Sodaro-Holdings*: a 3D white hat vs black hat lane-strategy game with the Secret Squirrel Project characters. |
| `v1/` | The original 2D desert racer, *Silicon Sands*. |

## Byte Trail (trail/)

Tick **Future mode · 2077** on the setup screen for hover vehicles, delivery drones, holo billboards and a neon road.


A trail-journey adventure with cyber awareness challenges. Pick a route and a departure month,
then manage supplies, cash, morale, device security and a crew of four as you travel day by day.

- **Routes:** the Oregon Trail (1840s), Lincoln Highway (1913), Route 66 (1926), Highway 1 (Pacific
  Coast Highway) and the Overseas Highway (Florida Keys). Each stop has a short history note.
- **Road events** are real-world scams: fake Wi-Fi, card skimmers, toll texts, QR stickers, AI voice
  clones and more. Safe choices earn points; mistakes cost cash, morale or security.
- **Holidays and seasons:** the in-game calendar triggers holiday events (New Year's, Valentine's Day,
  Tax Day, Memorial Day, Independence Day, Labor Day, Cybersecurity Awareness Month, Halloween,
  Thanksgiving, Cyber Monday, Winter Holidays). Each pairs a history note with the scam that spikes
  at that time of year. Scenery changes with the season.
- **Stops:** every stop has a security challenge drawn from the `content/` packs, so weekly packs show
  up here too. Some stops have a **tower**: a single-screen climbing level where you run, jump and
  climb ladders past malware orbs to reach the terminal.

Route data, holidays and road events live in `trail/js/data.js`. Progress saves in the browser.

## CTF-Sodaro-Holdings (ctf/)

A cinematic 3D spy-duel strategy game starring **White Squirrel** (white hat) and **Nightpaw** (black hat)
from the Secret Squirrel Project artwork. Each round has two halves:

- **Defend as White Squirrel:** place security controls (SOC Analyst, Patch Cannon, Firewall, Awareness
  Trainer, Honeypot, MFA Gate, EDR Sentinel, Segmentation Pylon, Immutable Backup) in five lanes to stop
  attack waves before they reach the data vault. Each defense counters specific attacks.
- **Attack as Nightpaw:** break through an AI-built defense and capture the flag three times before time runs out.
- **Heroes on the board:** White Squirrel and Nightpaw fight as live units. Defending, tap an empty tile to
  move White Squirrel (her sword hits attacks in front of her); Q *Blade Sweep* clears a lane, E *Rally the Line*
  repairs a lane and doubles its fire rate. Attacking, Nightpaw follows your attacks; Q *Shadow Step* makes the
  next 3 attacks invisible, E *Signal Jam* shuts off a defense. The rival hero is played by the computer: Nightpaw
  jams your defenses (tap to reboot) and White Squirrel chases your attacks.
- **Strategy:** tap a placed defense to upgrade it (up to level 3) or sell it. A lane with 3 different defenses,
  including a blocker and a shooter, is *layered* and gets +25% damage (defense in depth).
- **Spy duel traps:** before each half, answer a question from this week's pack to defuse a trap or reveal hidden honeypots.
- **Stays current:** the final defense wave of each round is a real threat from the newest weekly pack.
- **World theaters:** choose a map pin based on a real attack. Each one changes the strategy (wave mix,
  discounted and early-unlocked defenses, a cheaper signature attack): Colonial Pipeline (2021),
  WannaCry and the NHS (2017), NotPetya (2017), Shamoon at Saudi Aramco (2012), the Bangladesh Bank SWIFT
  heist (2016) and the Mirai botnet (2016). Edit `THEATERS` in `ctf/js/data.js` to add more.
- **Beyond Earth (coming soon):** Lunar Relay, Mars Colony, Europa Deep Ice, Asteroid Belt and First Contact
  are shown as locked missions (`MISSIONS` in `ctf/js/data.js`).

Character credit: White Squirrel, Nightpaw and the Secret Squirrel Project artwork are by **Todd Plumblee**
([@tmplumblee on Instagram](https://www.instagram.com/tmplumblee)). Web-sized copies are in `ctf/art/`.
The full-size originals are kept locally in `ctf/art/src/` and are not committed.

## Insider Access (office/)

A third-person (V for first-person) walk-around of a fictional company, *Halcyon Grid Systems*. You play an
authorized assessor working under written rules of engagement.

- **12 physical findings** to spot and photograph: a password on a sticky note, an unlocked laptop, a network
  diagram with IP ranges on a whiteboard, unattended printouts, a propped server-room door, a default-password
  label, a dropped USB drive, the Wi-Fi password on the fridge, a live lobby network jack, unshredded documents,
  an open admin session and a badge left on a desk. Each has a quiz, the evidence photo and the defender's fix.
- **4 staff encounters** that teach social engineering the right way: reception check-in, a tailgating test at
  the badge door, a break-room chat where people overshare, and a security guard who challenges you. Choices
  are graded *professional*, *acceptable* or *rules-of-engagement violation* (for example using a found
  password, or refusing to stop when challenged).
- **Training mode** shows markers with unlimited recon scans (F) and no timer. **Assessment mode** has no
  markers, 3 scans and 12 minutes.
- An **awareness kiosk** serves questions from this week's pack, so the weekly updates appear here too.
- Leaving through the exit writes a **findings report** (severity, recommendation, result and grade) that can be
  printed or saved as a PDF.
- **Cinematic rendering**: procedurally modelled people with joints, faces that blink and look at you, walk,
  idle and seated typing animation, skin and fabric materials, image-based lighting, soft shadows, ambient
  occlusion and a film grade. Phones get a lighter version automatically.

Everything in the building is fictional. The scenarios teach what assessors look for and how defenders fix it.

## Run it

v2 uses JavaScript modules, so it must be served over http rather than opened as a file:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765. GitHub Pages serves it as-is. The 3D engine (Three.js 0.160)
loads from the jsDelivr CDN, so players need internet access to that site.

Controls: ←/→ or A/D to steer · ↑/W to accelerate · ↓/S to brake · V to switch vision ·
1–4 to answer · P to pause · M to toggle sound.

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
| `index.html`, `mobile.html` | Page shells: title, HUD, challenge terminal, results |
| `css/v2.css` | All v2 UI styling |
| `js/v2/config.js` | Web vs mobile quality settings |
| `js/v2/world.js` | Track, city, props, checkpoints, boost pads, data shards, vision materials |
| `js/v2/cars.js` | Hover-car models, labels and threat rings |
| `js/v2/fx.js` | Bloom and colour-grade post-processing, code rain, weather |
| `js/v2/main.js` | Physics, rivals, camera, quiz flow, scoring, HUD, input, pack loading |
| `office/js/data.js` | Insider Access findings, encounters and briefing (edit to add scenarios) |
| `office/js/building.js` | The office floor, furniture, props and hotspots |
| `office/js/people.js` | Procedural human characters and their animation |
| `office/js/cinema.js` | Image-based lighting, shadows, ambient occlusion and film grade |
| `office/js/main.js` | Player, NPCs, encounters, HUD, minimap, report |
| `v1/` | The original 2D game |

Tuning constants such as speed, checkpoint positions, boost pads and points are at the top of `js/v2/main.js`.
Both versions share the same `content/` packs.

## Ideas for later

- A Study mode to browse every pack's questions and explanations outside a race.
- More tracks (a canyon run or a night circuit) chosen per weekly theme.
- A shared leaderboard or team scores.
- Item pickups themed on defenses, such as Patch (repair) or Sandbox (trap a rival).
