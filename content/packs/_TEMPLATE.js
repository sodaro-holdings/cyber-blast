/* =====================================================================
   WEEKLY PACK TEMPLATE — copy this file, rename it (e.g. 2026-w51.js),
   fill it in, then add its path to content/manifest.js.
   This template itself is NOT listed in the manifest, so it never loads.

   Rules the game checks on load (bad challenges are skipped and a
   warning is printed in the browser console):
     • question  — required
     • choices   — 2 to 4 answers
     • answer    — the index of the correct choice, counting from 0
                   (0 = first choice, 1 = second, ...)
   Choices are shuffled on screen, so write them in any order.

   Writing tips:
     • briefing: 1–3 sentences of story. Put the clue in here.
     • explain : what actually happened / why the answer is right.
     • tip     : one practical habit the player can use at work or home.
     • hint    : shown after a wrong guess (optional).
     • source  : where the facts came from, e.g. an advisory or article.
                 Check facts against a trusted source before publishing.
   ===================================================================== */
registerPack({
  id: '2026-w51',                       // unique, no spaces
  name: 'Week 51 · Your Theme Here',    // shown on the pack card
  type: 'weekly',                       // weekly | history | basics
  released: '2026-12-14',               // YYYY-MM-DD — newest weekly gets the NEW badge
  description: 'One line describing this week\'s threats.',
  challenges: [
    {
      id: 'w51-example',
      title: 'Example Headline',
      category: 'Phishing',
      year: 2026,
      briefing: 'A short story that sets up the question.',
      question: 'What should you do?',
      choices: [
        'The correct answer',
        'A believable wrong answer',
        'Another wrong answer',
        'A third wrong answer',
      ],
      answer: 0,
      hint: 'Optional nudge after a wrong guess.',
      explain: 'Why the answer is right and what really happened.',
      tip: 'One habit the player can use today.',
      source: 'Name of the advisory, report or article',
    },
  ],
});
