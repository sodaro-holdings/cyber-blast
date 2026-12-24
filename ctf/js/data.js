// CTF-Sodaro-Holdings — game data: white-hat defenses, black-hat attacks, counters, rounds,
// and the mapping that turns each week's quiz pack into named attack waves.

export const GRID = { lanes: 5, cols: 9 };

// ---------------- white hat: defenses ----------------
// kind: gen (makes credits), shooter, blocker, trap, aoe
export const DEFENSES = {
  soc:    { name: 'SOC Analyst',       icon: '🧑‍💻', cost: 50,  hp: 300,  kind: 'gen',     rate: 9,   amount: 25, cd: 5,  round: 1,
            blurb: 'Watches the logs and generates 25 credits every few seconds.', teaches: 'A security operations centre turns alerts into action. Without people watching, attacks go unseen.' },
  patch:  { name: 'Patch Cannon',      icon: '🩹', cost: 100, hp: 300,  kind: 'shooter', rate: 1.4, dmg: 20, cd: 6,  round: 1,
            blurb: 'Fires patches down its lane. Useless against zero-days (no patch exists yet).', teaches: 'Patching fixes known flaws quickly. Most breaches use bugs that already had a fix available.' },
  fw:     { name: 'Firewall',          icon: '🧱', cost: 50,  hp: 1600, kind: 'blocker', cd: 18, round: 1,
            blurb: 'A tough wall that holds attacks in place while other defenses work.', teaches: 'Firewalls block unwanted traffic, but one layer alone is never enough: that is defense in depth.' },
  train:  { name: 'Awareness Trainer', icon: '🎓', cost: 75,  hp: 300,  kind: 'shooter', rate: 2.0, dmg: 15, cd: 6,  round: 1,
            blurb: 'Quadruple damage against phishing and social engineering.', teaches: 'Trained people spot and report phishing. Reporting fast matters more than never clicking.' },
  honey:  { name: 'Honeypot',          icon: '🍯', cost: 25,  hp: 100,  kind: 'trap',    arm: 6,  cd: 20, round: 1,
            blurb: 'Arms after 6 seconds, then traps the first attack that touches it and reveals stealthy ones.', teaches: 'Honeypots and honeytokens are decoys: anyone touching them is an intruder, so they make great alarms.' },
  mfa:    { name: 'MFA Gate',          icon: '🔐', cost: 125, hp: 900,  kind: 'blocker', cd: 15, round: 2,
            blurb: 'Blocks like a wall and instantly stops credential attacks. Stolen passwords alone get nowhere.', teaches: 'Multi-factor authentication stops most password attacks. Phishing-resistant keys stop even more.' },
  edr:    { name: 'EDR Sentinel',      icon: '👁', cost: 175, hp: 300,  kind: 'shooter', rate: 0.7, dmg: 14, cd: 8,  round: 2,
            blurb: 'Rapid fire. Double damage to zero-days and ransomware because it watches behaviour, not signatures.', teaches: 'Endpoint detection and response spots suspicious behaviour even when the malware is brand new.' },
  seg:    { name: 'Segmentation Pylon', icon: '⛓', cost: 150, hp: 400, kind: 'aoe',     rate: 3.0, dmg: 40, radius: 1.6, cd: 10, round: 3,
            blurb: 'Pulses damage to everything nearby. Double damage to botnets and floods.', teaches: 'Network segmentation keeps an attacker in one zone and stops worms and botnets from spreading.' },
  backup: { name: 'Immutable Backup',  icon: '💾', cost: 150, hp: 700,  kind: 'blocker', cd: 15, round: 3,
            blurb: 'Ransomware cannot hurt it, and it shreds ransomware that tries.', teaches: 'Offline or immutable backups mean you can restore instead of paying a ransom.' },
};

// ---------------- black hat: attacks ----------------
export const ATTACKS = {
  phish:  { name: 'Phishing Lure',       icon: '🎣', hp: 120,  speed: 0.55, dps: 20, cost: 25,  tag: 'social',
            counter: 'Awareness Trainer', blurb: 'Fast and cheap. Hooks the unwary.' },
  cred:   { name: 'Credential Stuffer',  icon: '🗝', hp: 220,  speed: 0.45, dps: 25, cost: 50,  tag: 'cred',
            counter: 'MFA Gate', blurb: 'Tries leaked passwords everywhere. Dies instantly at an MFA Gate.' },
  bot:    { name: 'Botnet Swarm',        icon: '🛸', hp: 45,   speed: 0.8,  dps: 10, cost: 75,  tag: 'swarm', swarm: 4,
            counter: 'Segmentation Pylon', blurb: 'Four small, fast bots at once.' },
  ransom: { name: 'Ransomware Crawler',  icon: '🔒', hp: 700,  speed: 0.3,  dps: 55, cost: 125, tag: 'ransom',
            counter: 'Immutable Backup, EDR', blurb: 'Armoured and slow. Encrypts whatever it chews.' },
  zday:   { name: 'Zero-Day Exploit',    icon: '💥', hp: 320,  speed: 0.5,  dps: 30, cost: 150, tag: 'zday', vault: true,
            counter: 'EDR Sentinel', blurb: 'Leaps the first wall it meets. Patches cannot touch it.' },
  supply: { name: 'Supply-Chain Implant', icon: '📦', hp: 260, speed: 0.4,  dps: 30, cost: 125, tag: 'supply', mid: true,
            counter: 'Layered defenses near the vault', blurb: 'Appears halfway down the lane, inside a trusted delivery.' },
  ddos:   { name: 'DDoS Flood',          icon: '🌊', hp: 1000, speed: 0.25, dps: 12, cost: 150, tag: 'swarm',
            counter: 'Segmentation Pylon', blurb: 'A huge, slow wall of junk traffic.' },
  nightpaw: { name: 'NIGHTPAW',          icon: '🐾', hp: 1800, speed: 0.33, dps: 80, cost: 999, tag: 'boss', stealth: true,
            counter: 'Honeypot to reveal, then everything', blurb: 'The black hat in person. Invisible until close or revealed by a honeypot.' },
};

// multiplier[defenseId][attackTag]
export const COUNTERS = {
  patch: { zday: 0, boss: 0.5 },
  train: { social: 4 },
  edr: { zday: 2, ransom: 2 },
  seg: { swarm: 2 },
  backup: { ransom: 3 },
};

// ---------------- rounds ----------------
// Each round = DEFEND (you are White Squirrel) then ATTACK (you are Nightpaw).
export const ROUNDS = [
  { n: 1, title: 'Round 1 · First Contact', start: 175, attackBudget: 250, attackTime: 75,
    waves: [ ['phish', 'phish', 'phish', 'cred'], ['phish', 'cred', 'phish', 'bot', 'cred', 'phish'], ['WEEKLY', 'phish', 'bot', 'cred', 'ransom', 'phish', 'phish'] ],
    ai: ['soc', 'soc', 'patch', 'patch', 'train', 'fw', 'honey'] },
  { n: 2, title: 'Round 2 · Escalation', start: 200, attackBudget: 325, attackTime: 80,
    waves: [ ['cred', 'phish', 'bot', 'cred', 'phish', 'supply'], ['ransom', 'phish', 'zday', 'cred', 'bot', 'phish', 'cred'], ['WEEKLY', 'zday', 'ransom', 'bot', 'bot', 'cred', 'supply', 'phish', 'phish'] ],
    ai: ['soc', 'soc', 'soc', 'patch', 'edr', 'mfa', 'train', 'fw', 'fw', 'honey'] },
  { n: 3, title: 'Round 3 · The Black Hat Arrives', start: 225, attackBudget: 400, attackTime: 85,
    waves: [ ['ddos', 'bot', 'cred', 'phish', 'zday', 'supply', 'ransom'], ['ransom', 'zday', 'bot', 'ddos', 'cred', 'phish', 'supply', 'bot'], ['WEEKLY', 'nightpaw', 'ransom', 'zday', 'ddos', 'bot', 'cred', 'supply', 'phish', 'bot'] ],
    ai: ['soc', 'soc', 'soc', 'patch', 'patch', 'edr', 'edr', 'mfa', 'seg', 'backup', 'train', 'fw', 'honey'] },
];

// ---------------- weekly current events -> attack type ----------------
const RULES = [
  [/ransom|extort|encrypt|leak site|akira|lockbit/i, 'ransom'],
  [/zero[- ]?day|exploit|cve|vulnerab|flaw|patch tuesday|kev|unpatched/i, 'zday'],
  [/supply|pipeline|package|npm|pypi|build|vendor|third[- ]party|ci\b|github actions|update/i, 'supply'],
  [/password|credential|login|token|mfa|account takeover|stuffing|secret|key/i, 'cred'],
  [/ddos|botnet|bot\b|flood|iot|router/i, 'bot'],
  [/phish|scam|smish|text|email|lure|fake|job|gift|deliver|voice|deepfake|qr/i, 'phish'],
];
export function threatTypeFor(ch) {
  const s = [ch.category, ch.title, ch.briefing].filter(Boolean).join(' ');
  for (const [re, t] of RULES) if (re.test(s)) return t;
  return 'phish';
}

export const SPY_LINES = {
  ws: ['Not on my line.', 'Honor. Blade. Line.', 'Every packet answers to me.', 'Defense in depth, Nightpaw.'],
  np: ['Your walls have cracks, Squirrel.', 'I only need one way in.', 'Silence is my exploit.', 'Patch faster.'],
};

// ---------------- world theaters: real cyber attacks change the strategy ----------------
// x/y are positions on the 1000x500 holo map (equirectangular: x = (lon+180)/360*1000, y = (90-lat)/180*500).
// mix: extra attacks added to every defense wave. discount: defense cost multipliers. early: defenses unlocked
// from round 1. sig: the signature attack, 30% cheaper when you play Nightpaw here.
export const THEATERS = [
  { id: 'na', lx: 0, ly: -16, la: 'middle', region: 'North America', op: 'Operation Pipeline', year: 2021, event: 'Colonial Pipeline ransomware', x: 267, y: 158,
    story: 'A ransomware gang got into a fuel pipeline company through an old VPN account that only needed a password. The company shut the pipeline down for days and fuel shortages followed along the U.S. East Coast.',
    mix: ['ransom', 'cred'], discount: { backup: 0.6, mfa: 0.8 }, early: ['backup'], sig: 'ransom',
    defend: 'Ransomware-heavy waves. Immutable Backups are 40% cheaper and unlocked from round 1. MFA Gates are 20% cheaper.',
    attack: 'Ransomware Crawlers cost 30% less. Look for lanes with no backup behind the firewall.',
    lesson: 'Put MFA on every remote-access account, and delete accounts nobody uses.' },
  { id: 'uk', lx: -12, ly: -10, la: 'end', region: 'United Kingdom', op: 'Operation Outbreak', year: 2017, event: 'WannaCry hits the NHS', x: 500, y: 108,
    story: 'The WannaCry worm spread on its own between unpatched Windows computers, locking files in hospitals across the UK National Health Service and in organizations in many other countries. Microsoft had released the fix two months earlier.',
    mix: ['bot', 'bot'], discount: { patch: 0.7 }, early: [], sig: 'bot',
    defend: 'Worm swarms spread across lanes. Patch Cannons are 30% cheaper: patching fast is the counter.',
    attack: 'Botnet Swarms cost 30% less. Worms love lanes with no Segmentation Pylon.',
    lesson: 'Install security updates quickly, especially for flaws that are already being exploited.' },
  { id: 'eu', lx: 12, ly: -12, la: 'start', region: 'Ukraine & Europe', op: 'Operation Poisoned Update', year: 2017, event: 'NotPetya', x: 585, y: 110,
    story: 'Attackers hijacked the update system of M.E.Doc, an accounting program widely used in Ukraine. The fake update carried NotPetya, which wiped computers and spread to global companies, causing billions of dollars in damage.',
    mix: ['supply', 'supply'], discount: { seg: 0.8 }, early: ['seg'], sig: 'supply',
    defend: 'Supply-chain implants appear in the middle of lanes. Segmentation Pylons are unlocked from round 1 and 20% cheaper.',
    attack: 'Supply-Chain Implants cost 30% less and skip the front defenses.',
    lesson: 'Segment networks so one infected machine cannot reach everything, and verify software updates.' },
  { id: 'me', lx: -10, ly: 24, la: 'end', region: 'Middle East', op: 'Operation Wiper', year: 2012, event: 'Shamoon at Saudi Aramco', x: 639, y: 178,
    story: 'The Shamoon malware erased the hard drives of roughly 30,000 computers at the oil company Saudi Aramco, replacing files with an image. The company had to rebuild much of its office network.',
    mix: ['ransom', 'zday'], discount: { backup: 0.7, edr: 0.85 }, early: ['backup'], sig: 'zday',
    defend: 'Destructive wipers hit hard. Immutable Backups are 30% cheaper and unlocked from round 1. EDR is 15% cheaper.',
    attack: 'Zero-Day Exploits cost 30% less. Strike lanes without an EDR Sentinel.',
    lesson: 'Keep offline or immutable backups and practice restoring them. A wiper leaves nothing to negotiate.' },
  { id: 'asia', lx: 0, ly: -16, la: 'middle', region: 'South Asia', op: 'Operation Heist', year: 2016, event: 'Bangladesh Bank SWIFT heist', x: 750, y: 184,
    story: 'Attackers broke into Bangladesh Bank, used its credentials to send fraudulent payment orders over the SWIFT banking network, and stole about 81 million dollars. A typo in one order helped stop even larger transfers.',
    mix: ['cred', 'cred', 'phish'], discount: { mfa: 0.6, train: 0.8 }, early: ['mfa'], sig: 'cred',
    defend: 'Credential attacks everywhere. MFA Gates are unlocked from round 1 and 40% cheaper. Awareness Trainers are 20% cheaper.',
    attack: 'Credential Stuffers cost 30% less. Lanes without an MFA Gate are wide open.',
    lesson: 'Protect payment systems with MFA, separate approval steps and alerts for unusual transfers.' },
  { id: 'global', lx: 0, ly: 28, la: 'middle', region: 'Global Internet', op: 'Operation Swarm', year: 2016, event: 'Mirai IoT botnet', x: 403, y: 139,
    story: 'The Mirai botnet took over hundreds of thousands of cameras and routers that still used factory-default passwords. In October 2016 it flooded the DNS provider Dyn, making major websites unreachable for many users.',
    mix: ['ddos', 'bot'], discount: { fw: 0.6, seg: 0.85 }, early: ['seg'], sig: 'ddos',
    defend: 'DDoS floods and botnets. Firewalls are 40% cheaper; Segmentation Pylons are unlocked from round 1.',
    attack: 'DDoS Floods cost 30% less. Overwhelm lanes that rely on a single blocker.',
    lesson: 'Change default passwords on every device, and keep connected devices updated.' },
];

// ---------------- beyond Earth: coming soon ----------------
export const MISSIONS = [
  { id: 'moon', icon: '🌕', name: 'Lunar Relay', op: 'Operation Far Side', teaser: 'A relay station nobody can reach for weeks. Every patch must be sent remotely and signed, or the station is lost.' },
  { id: 'mars', icon: '🔴', name: 'Mars Colony', op: 'Operation Red Uplink', teaser: 'Messages to Earth take up to about 22 minutes each way. No live help desk: the colony\'s defenses must respond on their own.' },
  { id: 'europa', icon: '🧊', name: 'Europa Deep Ice', op: 'Operation Deep Ice', teaser: 'A probe under the ice sends home a few bytes at a time. Tampered data could fake a discovery: sign everything.' },
  { id: 'belt', icon: '☄️', name: 'Asteroid Belt', op: 'Operation Rock Miner', teaser: 'A fleet of mining robots runs on firmware from a dozen vendors. One poisoned update could hijack them all.' },
  { id: 'contact', icon: '👽', name: 'First Contact', op: 'Operation Unknown Signal', teaser: 'An alien signal speaks a protocol no one has seen and asks to run code on our systems. Zero trust meets the unknown.' },
];
