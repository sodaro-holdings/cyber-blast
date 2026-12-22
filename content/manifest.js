/* =====================================================================
   CYBER BLAST — CONTENT MANIFEST
   ---------------------------------------------------------------------
   This is the only file you need to touch to publish new content.

   WEEKLY UPDATE:
     1. Copy content/packs/_TEMPLATE.js to a new file, e.g.
        content/packs/2026-w51.js
     2. Fill in the challenges (see the template for every field).
     3. Add the file's path to the list below.
   The newest pack with type "weekly" is automatically highlighted
   on the title screen as "NEW THIS WEEK".
   ===================================================================== */
window.CYBER_MANIFEST = [
  'content/packs/2026-w52.js',
  'content/packs/2026-w51.js',
  'content/packs/2026-w50-holiday-threats.js',
  'content/packs/basics.js',
  'content/packs/hall-of-infamy.js',
];

window.CYBER_PACKS = [];
window.registerPack = function (pack) { window.CYBER_PACKS.push(pack); };
