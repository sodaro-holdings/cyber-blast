/* Cyber Blast: Byte Trail — routes, landmarks, holidays and road events.
   Distances are approximate and rounded for gameplay. History notes are short
   summaries; check them against a trusted source before changing them. */
(function () {
  'use strict';

  // ---------- Routes ----------
  // lon/lat are real coordinates; miles = approximate distance from the previous stop.
  // art: which scene to draw. tower: a climbing level guards this stop.
  const ROUTES = [
    {
      id: 'oregon', name: 'The Oregon Trail', era: 'Historic trail · 1840s', vehicle: 'wagon',
      difficulty: 'Hard', mpd: 42, color: '#e0a040', theme: 'prairie',
      blurb: 'Follow the wagon ruts of the 1840s emigrants from Missouri to the Willamette Valley.',
      stops: [
        { name: 'Independence', state: 'MO', lon: -94.42, lat: 39.09, art: 'town', year: '1840s',
          note: 'A main jumping-off point for the Oregon Trail. Emigrants bought wagons, oxen and supplies here before heading west.' },
        { name: 'Fort Kearny', state: 'NE', lon: -98.95, lat: 40.64, miles: 320, art: 'fort', year: '1848', tower: true,
          note: 'Built in 1848 to protect travelers along the Platte River. It was the first military post on the trail west.' },
        { name: 'Chimney Rock', state: 'NE', lon: -103.35, lat: 41.70, miles: 250, art: 'spire', year: '1840s',
          note: 'A rock spire visible for miles across the plains. It is one of the landmarks mentioned most often in emigrant diaries.' },
        { name: 'Independence Rock', state: 'WY', lon: -107.13, lat: 42.49, miles: 260, art: 'dome', year: '1840s',
          note: 'Emigrants tried to reach this granite dome by the Fourth of July to stay on schedule. Many carved their names into it.' },
        { name: 'South Pass', state: 'WY', lon: -108.88, lat: 42.36, miles: 100, art: 'pass', year: '1840s',
          note: 'A broad, gentle saddle where the trail crossed the Continental Divide. It made wagon travel over the Rockies possible.' },
        { name: 'Fort Hall', state: 'ID', lon: -112.44, lat: 43.03, miles: 330, art: 'fort', year: '1834', tower: true,
          note: 'A trading post on the Snake River where travelers rested and resupplied. Near here, many California-bound wagons split away.' },
        { name: 'The Dalles', state: 'OR', lon: -121.18, lat: 45.60, miles: 580, art: 'river', year: '1846',
          note: 'Travelers had a hard choice here: raft down the dangerous Columbia River, or (from 1846) pay a toll for the Barlow Road around Mount Hood.' },
        { name: 'Oregon City', state: 'OR', lon: -122.61, lat: 45.36, miles: 120, art: 'town', year: '1840s', tower: true,
          note: 'The end of the Oregon Trail. The roughly 2,000-mile trip usually took four to six months by wagon.' },
      ],
    },
    {
      id: 'lincoln', name: 'Lincoln Highway', era: 'First coast-to-coast road · 1913', vehicle: 'classic',
      difficulty: 'Medium', mpd: 210, color: '#d84a4a', theme: 'plains',
      blurb: 'Drive one of the first highways planned to cross the whole country, Times Square to the Golden Gate.',
      stops: [
        { name: 'Times Square', state: 'NY', lon: -73.99, lat: 40.76, art: 'city', year: '1913',
          note: 'The Lincoln Highway, announced in 1913, was one of the first roads planned to cross the whole country. It started here.' },
        { name: 'Gettysburg', state: 'PA', lon: -77.23, lat: 39.83, miles: 200, art: 'monument', year: '1863',
          note: 'President Lincoln gave the Gettysburg Address here in November 1863. The highway named for him runs through town.' },
        { name: 'Omaha', state: 'NE', lon: -95.93, lat: 41.26, miles: 1100, art: 'city', year: '1919', tower: true,
          note: 'In 1919 a U.S. Army convoy, with a young Dwight Eisenhower aboard, crossed the country on this road. The slow, rough trip later shaped his push for the Interstate Highway System.' },
        { name: 'Cheyenne', state: 'WY', lon: -104.82, lat: 41.14, miles: 500, art: 'pass', year: '1913',
          note: 'Between Cheyenne and Laramie the highway climbs to its highest point, about 8,800 feet up at Sherman Summit.' },
        { name: 'Salt Lake City', state: 'UT', lon: -111.89, lat: 40.76, miles: 440, art: 'city', year: '1913', tower: true,
          note: 'West of here, the highway crossed the Great Salt Lake Desert, one of the toughest stretches for early motorists.' },
        { name: 'Lincoln Park', state: 'CA', lon: -122.50, lat: 37.78, miles: 750, art: 'suspension', year: '1913', tower: true,
          note: 'The western end of the Lincoln Highway, in San Francisco\'s Lincoln Park overlooking the Golden Gate.' },
      ],
    },
    {
      id: 'r66', name: 'Route 66', era: 'The Mother Road · 1926', vehicle: 'convertible',
      difficulty: 'Medium', mpd: 230, color: '#3fb6e8', theme: 'desert',
      blurb: 'Neon motels, diners and desert sky from Chicago to the Pacific on America\'s most famous highway.',
      stops: [
        { name: 'Chicago', state: 'IL', lon: -87.62, lat: 41.88, art: 'city', year: '1926',
          note: 'Route 66 began here in 1926. John Steinbeck later called it "the mother road" in The Grapes of Wrath.' },
        { name: 'Chain of Rocks Bridge', state: 'MO', lon: -90.18, lat: 38.76, miles: 300, art: 'arch', year: '1929', tower: true,
          note: 'This bridge carried Route 66 over the Mississippi River. It is famous for the 22-degree bend in the middle.' },
        { name: 'Tulsa', state: 'OK', lon: -95.99, lat: 36.15, miles: 400, art: 'city', year: '1926',
          note: 'Hometown of Cyrus Avery, often called the "Father of Route 66" for leading the effort to create the highway.' },
        { name: 'Cadillac Ranch', state: 'TX', lon: -101.99, lat: 35.19, miles: 360, art: 'cars', year: '1974', tower: true,
          note: 'Ten old Cadillacs buried nose-first in a field near Amarillo in 1974. Visitors are still encouraged to spray-paint them.' },
        { name: 'Petrified Forest', state: 'AZ', lon: -109.78, lat: 35.07, miles: 450, art: 'petrified', year: '1962',
          note: 'The only national park that Route 66 passed through, full of ancient logs turned to stone.' },
        { name: 'Santa Monica Pier', state: 'CA', lon: -118.50, lat: 34.01, miles: 900, art: 'pier', year: '1985', tower: true,
          note: 'A sign on the pier marks the symbolic end of the trail. Route 66 was removed from the U.S. highway system in 1985.' },
      ],
    },
    {
      id: 'pch', name: 'Highway 1', era: 'Pacific Coast Highway', vehicle: 'van',
      difficulty: 'Easy', mpd: 95, color: '#3fd0b0', theme: 'coast',
      blurb: 'Cliffs, surf and fog along California\'s coast, from Dana Point to the redwoods.',
      stops: [
        { name: 'Dana Point', state: 'CA', lon: -117.68, lat: 33.46, art: 'beach', year: '1930s',
          note: 'The southern start of California State Route 1, the road most people call the Pacific Coast Highway.' },
        { name: 'Hearst Castle', state: 'CA', lon: -121.17, lat: 35.69, miles: 290, art: 'castle', year: '1919', tower: true,
          note: 'Publisher William Randolph Hearst built this hilltop estate between 1919 and 1947.' },
        { name: 'Bixby Creek Bridge', state: 'CA', lon: -121.90, lat: 36.37, miles: 75, art: 'archbridge', year: '1932',
          note: 'Finished in 1932, it was one of the tallest single-span concrete bridges in the world when it was built.' },
        { name: 'Monterey', state: 'CA', lon: -121.89, lat: 36.60, miles: 20, art: 'city', year: '1945',
          note: 'Home of Cannery Row, the sardine-canning street made famous by John Steinbeck\'s 1945 novel.' },
        { name: 'Golden Gate Bridge', state: 'CA', lon: -122.48, lat: 37.82, miles: 120, art: 'suspension', year: '1937', tower: true,
          note: 'When it opened in 1937, it had the longest main span of any suspension bridge in the world.' },
        { name: 'Leggett', state: 'CA', lon: -123.71, lat: 39.87, miles: 190, art: 'redwood', year: '1930s', tower: true,
          note: 'Highway 1 ends here among the redwoods, where it meets U.S. Route 101.' },
      ],
    },
    {
      id: 'keys', name: 'Overseas Highway', era: 'Florida Keys · 1938', vehicle: 'jeep',
      difficulty: 'Easy', mpd: 12, color: '#ff8fb0', theme: 'tropics',
      blurb: 'Island-hop over turquoise water on the road built atop an old railroad, all the way to Mile Marker 0.',
      stops: [
        { name: 'Key Largo', state: 'FL', lon: -80.45, lat: 25.09, art: 'beach', year: '1912',
          note: 'Henry Flagler\'s Overseas Railroad reached Key West in 1912. The highway that replaced it opened in 1938.' },
        { name: 'Islamorada', state: 'FL', lon: -80.63, lat: 24.92, miles: 15, art: 'beach', year: '1935', tower: true,
          note: 'The 1935 Labor Day Hurricane, one of the strongest ever to hit the U.S., struck here and wrecked the railroad.' },
        { name: 'Long Key', state: 'FL', lon: -80.83, lat: 24.82, miles: 18, art: 'beach', year: '1920s',
          note: 'Author Zane Grey led a famous fishing club here until the 1935 hurricane destroyed it.' },
        { name: 'Seven Mile Bridge', state: 'FL', lon: -81.17, lat: 24.70, miles: 20, art: 'longbridge', year: '1982',
          note: 'The new bridge opened in 1982. Workers who built the original railroad bridge lived on tiny Pigeon Key below.' },
        { name: 'Bahia Honda', state: 'FL', lon: -81.24, lat: 24.66, miles: 12, art: 'longbridge', year: '1938',
          note: 'The old railroad bridge here was so deep that the highway was built on top of its steel trusses.' },
        { name: 'Key West', state: 'FL', lon: -81.80, lat: 24.55, miles: 37, art: 'beach', year: '1912', tower: true,
          note: 'Mile Marker 0, the southern end of U.S. Route 1. The Southernmost Point buoy says Cuba is 90 miles away.' },
      ],
    },
  ];

  // ---------- Holidays ----------
  // when(year) returns [month(0-11), day]. Each holiday pairs a short history note with a
  // scam that really does spike around that time of year.
  const nth = (y, m, wd, n) => { const d = new Date(y, m, 1); const off = (wd - d.getDay() + 7) % 7; return [m, 1 + off + (n - 1) * 7]; };
  const last = (y, m, wd) => { const d = new Date(y, m + 1, 0); const off = (d.getDay() - wd + 7) % 7; return [m, d.getDate() - off]; };

  const HOLIDAYS = [
    { id: 'newyear', name: "New Year's Day", icon: '🎆', deco: 'fireworks', when: () => [0, 1],
      history: 'The famous ball drop in Times Square began on New Year\'s Eve 1907.',
      scenario: 'The crew makes New Year\'s resolutions around the campfire. Byte\'s phone still uses the same password for email, banking and games.',
      question: 'Which resolution would protect the crew the most?',
      choices: ['Use a password manager, unique passwords and MFA', 'Add a 1 to the end of the old password', 'Write all the passwords on a sticky note', 'Change nothing; nobody wants our accounts'],
      answer: 0, explain: 'One leaked password unlocks every account that reuses it. A password manager makes unique passwords easy, and MFA stops most stolen-password logins.' },
    { id: 'valentine', name: "Valentine's Day", icon: '💘', deco: 'hearts', when: () => [1, 14],
      history: 'Esther Howland of Massachusetts helped popularize mass-produced valentine cards in America in the 1840s.',
      scenario: 'Echo has been chatting with a charming match online for weeks. They never video-call, and now they need $500 in gift cards for an "emergency".',
      question: 'What is the safest move?',
      choices: ['Send the gift cards; true love helps', 'Stop and recognize the signs of a romance scam; never send money to someone you haven\'t met', 'Send half the amount', 'Send crypto instead of gift cards'],
      answer: 1, explain: 'Romance scammers build trust for weeks, avoid video calls, then invent emergencies. Requests for gift cards, wire transfers or crypto are the giveaway.' },
    { id: 'taxday', name: 'Tax Day', icon: '🧾', deco: 'none', when: () => [3, 15],
      history: 'The 16th Amendment, ratified in 1913, allowed the federal income tax.',
      scenario: 'A text arrives: "IRS NOTICE: you owe back taxes. Pay now at the link or face arrest today."',
      question: 'What should the crew do?',
      choices: ['Pay quickly to avoid arrest', 'Reply STOP', 'Ignore the link; the IRS doesn\'t start contact by text to demand payment. Check your account at IRS.gov', 'Call the number in the text'],
      answer: 2, explain: 'The IRS doesn\'t start contact by text, email or social media to demand payment, and it doesn\'t threaten immediate arrest. Go to IRS.gov yourself.' },
    { id: 'memorial', name: 'Memorial Day', icon: '🇺🇸', deco: 'flags', when: (y) => last(y, 4, 1),
      history: 'It began after the Civil War as Decoration Day. Since 1971 it has been a federal holiday on the last Monday in May.',
      scenario: 'A caller collecting for a veterans\' charity pushes for a donation right now by card over the phone. They won\'t give a website.',
      question: 'How should the crew give safely?',
      choices: ['Give the card number now', 'Look up the charity independently (for example on a charity watchdog site) and donate through its official website', 'Send cash by mail to the caller', 'Pay with a gift card'],
      answer: 1, explain: 'Fake charities use holidays and emotion to rush you. Check the charity yourself and give through its own website.' },
    { id: 'july4', name: 'Independence Day', icon: '🎇', deco: 'fireworks', when: () => [6, 4],
      history: 'The Continental Congress adopted the Declaration of Independence on July 4, 1776. Oregon Trail travelers aimed to reach Independence Rock by this date.',
      scenario: 'A social media account is selling last-minute tickets to a sold-out fireworks cruise. They only take payment by an instant-pay app "as friends".',
      question: 'What is the red flag?',
      choices: ['The cruise has fireworks', 'Payment by instant-pay app "as friends" has no buyer protection, a classic ticket-scam sign', 'The seller uses emojis', 'Nothing; it\'s a great deal'],
      answer: 1, explain: 'Ticket scammers ask for payment methods you can\'t reverse. Buy from the official seller or use a payment method with protection.' },
    { id: 'labor', name: 'Labor Day', icon: '🛠', deco: 'flags', when: (y) => nth(y, 8, 1, 1),
      history: 'Labor Day became a federal holiday in 1894.',
      scenario: 'Nova gets a text: "Your student loans qualify for instant forgiveness! Act today, small processing fee required."',
      question: 'What should Nova do?',
      choices: ['Pay the processing fee', 'Ignore it; real loan programs don\'t charge fees to apply. Check with the loan servicer or studentaid.gov', 'Give their login to the texter to check', 'Forward it to friends'],
      answer: 1, explain: 'Loan forgiveness scams pressure you with deadlines and fees. Official help is free and found through your servicer or the government site.' },
    { id: 'csam', name: 'Cybersecurity Awareness Month', icon: '🛡', deco: 'none', when: () => [9, 1],
      history: 'October has been Cybersecurity Awareness Month in the U.S. since 2004.',
      scenario: 'The crew celebrates with a security checkup. Patch\'s laptop has been showing "Update available" for three weeks.',
      question: 'What is the best reason to install updates promptly?',
      choices: ['New wallpapers', 'Updates fix security holes that attackers actively exploit', 'They make the battery icon nicer', 'Updates are optional and don\'t matter'],
      answer: 1, explain: 'Many big attacks used holes that already had a fix. Turn on automatic updates for your devices and apps.' },
    { id: 'halloween', name: 'Halloween', icon: '🎃', deco: 'pumpkins', when: () => [9, 31],
      history: 'Irish immigrants brought the jack-o\'-lantern tradition to America, swapping carved turnips for pumpkins.',
      scenario: 'A site offers every new horror movie free if you install its "special video player".',
      question: 'What is the scary part?',
      choices: ['The movies', 'The "player" is probably malware; only install software from trusted sources', 'The pop-up ads are spooky', 'Nothing; free is free'],
      answer: 1, explain: 'Fake players and codecs are a common way to spread malware. Stick to official app stores and real streaming services.' },
    { id: 'thanks', name: 'Thanksgiving', icon: '🦃', deco: 'leaves', when: (y) => nth(y, 10, 4, 4),
      history: 'President Lincoln proclaimed a national day of Thanksgiving in 1863.',
      scenario: 'Grandma calls: someone phoned her claiming to be Patch, in jail and needing bail money wired today. "Don\'t tell anyone!"',
      question: 'What should the family do?',
      choices: ['Wire the money fast', 'Hang up and call Patch (or another relative) on a known number; agree on a family code word', 'Keep it secret like the caller asked', 'Send gift cards instead'],
      answer: 1, explain: 'The "grandparent scam" uses panic and secrecy, and AI voice cloning can make it sound real. Verify on a number you already know.' },
    { id: 'cybermon', name: 'Cyber Monday', icon: '🛒', deco: 'none', when: (y) => { const [m, d] = nth(y, 10, 4, 4); const t = new Date(y, m, d + 4); return [t.getMonth(), t.getDate()]; },
      history: 'The name "Cyber Monday" was coined in 2005 by the National Retail Federation\'s Shop.org.',
      scenario: 'An ad shows game consoles at 85% off from a store nobody has heard of. The site is only a week old.',
      question: 'What should the crew check first?',
      choices: ['Whether the logo looks cool', 'Reviews and site age, and pay by credit card for protection. Deals that are too good are usually fake shops', 'Whether it ships free', 'Nothing; buy two'],
      answer: 1, explain: 'Fake shops pop up every shopping season. Look the store up, check reviews and pay with a method that lets you dispute charges.' },
    { id: 'winter', name: 'Winter Holidays', icon: '🎁', deco: 'lights', when: () => [11, 24],
      history: 'Christmas Day became a U.S. federal holiday in 1870.',
      scenario: 'A text says: "Your package is held. Pay $1.99 redelivery fee: dlvry-help.co"',
      question: 'What is the safest move?',
      choices: ['Pay; it\'s only $1.99', 'Don\'t click. Check the tracking number on the shipper\'s official app or website', 'Reply with your address', 'Click to see if it looks real'],
      answer: 1, explain: 'Delivery texts are the top holiday scam. The tiny fee is bait to steal card details. Go to the official site yourself.' },
  ];

  // ---------- Road events (cyber awareness) ----------
  // fx: changes to apply. sec = device security, morale, cash, supplies, health (one crew member), days.
  const CYBER_EVENTS = [
    { id: 'wifi', title: 'Free Diner Wi-Fi', icon: '📶',
      text: 'The diner offers "FREE_DINER_WIFI" with no password. Byte wants to check the crew\'s bank balance.',
      choices: [
        { t: 'Use the phone\'s mobile data or a trusted VPN instead', good: true, out: 'Smart. Open Wi-Fi can be watched, or faked by someone nearby.' },
        { t: 'Connect and log in to the bank', good: false, out: 'A fake hotspot with the same name captured the login. The bank froze the account for a day.', fx: { sec: -15, cash: -60, days: 1 } },
      ], lesson: 'Avoid sensitive logins on open Wi-Fi. Use mobile data, your own hotspot or a VPN.' },
    { id: 'skimmer', title: 'Gas Pump Card Reader', icon: '⛽',
      text: 'The card slot on pump 4 looks loose and a different color from the others.',
      choices: [
        { t: 'Use another pump with tap-to-pay, or pay inside', good: true, out: 'Good eye. That reader had a skimmer glued on top.' },
        { t: 'Swipe anyway, the line is long', good: false, out: 'A skimmer copied the card. The bank stopped fraud, but the card is cancelled.', fx: { cash: -80, sec: -10 } },
      ], lesson: 'Wiggle card readers, prefer tap-to-pay, and watch your statements.' },
    { id: 'toll', title: 'Unpaid Toll Text', icon: '🚧',
      text: '"Final notice: unpaid toll balance $4.15. Pay now to avoid fees: toll-pay-help.xyz"',
      choices: [
        { t: 'Delete it and check the official toll account directly', good: true, out: 'Right. Toll-text scams have been widespread; the FBI has warned about them.' },
        { t: 'Pay the $4.15 to be safe', good: false, out: 'The site stole the card details and ran up charges.', fx: { cash: -90, sec: -10 } },
      ], lesson: 'Never pay from a link in a surprise text. Go to the official site or app yourself.' },
    { id: 'usb', title: 'Rest Stop Charging Kiosk', icon: '🔌',
      text: 'Phones are dying. A rest stop has free USB charging cables built into a kiosk.',
      choices: [
        { t: 'Use our own charger in a wall outlet, or a power bank', good: true, out: 'Safe charging. Unknown USB ports can, in rare cases, carry data as well as power.' },
        { t: 'Plug into the kiosk cable', good: false, out: 'The kiosk cable was tampered with and tried to push a "trust this computer" prompt. Echo tapped yes.', fx: { sec: -15 } },
      ], lesson: 'Carry your own charger or a power bank. Never tap "Trust this computer" for a public port.' },
    { id: 'qr', title: 'Parking Meter QR Code', icon: '🅿️',
      text: 'A sticker on the parking meter says "Scan to pay". It looks stuck over another label.',
      choices: [
        { t: 'Pay with the city\'s official app or the meter itself', good: true, out: 'Nice. The sticker was a fake QR code that led to a phishing page.' },
        { t: 'Scan the sticker and pay', good: false, out: 'The QR code led to a fake payment site.', fx: { cash: -50, sec: -10 } },
      ], lesson: 'Check for stickers over QR codes and pay through official apps or sites.' },
    { id: 'motel', title: 'Late-Night Front Desk Call', icon: '🏨',
      text: 'At 2 a.m., the room phone rings: "Front desk here. Our system crashed. Please confirm your card number."',
      choices: [
        { t: 'Hang up and walk to (or call) the front desk directly', good: true, out: 'Correct. The front desk never called; it was a scammer dialing rooms.' },
        { t: 'Read out the card number', good: false, out: 'It was a scammer dialing room numbers. The card was used within minutes.', fx: { cash: -120, morale: -5 } },
      ], lesson: 'Hang up and contact the business using a number you find yourself.' },
    { id: 'drive', title: 'USB Drive in the Parking Lot', icon: '💾',
      text: 'Patch finds a USB drive labeled "Payroll & Bonuses" next to the van.',
      choices: [
        { t: 'Leave it, or hand it to the business\'s staff without plugging it in', good: true, out: 'Good call. Dropped drives are a classic way to spread malware.' },
        { t: 'Plug it in to find the owner', good: false, out: 'The drive installed malware on the laptop.', fx: { sec: -20, days: 1 } },
      ], lesson: 'Never plug in unknown USB drives. Curiosity is exactly what attackers count on.' },
    { id: 'post', title: 'Live Vacation Posts', icon: '📸',
      text: 'Nova wants to post "Gone for 3 weeks! House empty lol" with a live location tag.',
      choices: [
        { t: 'Post the photos after getting home, without the live location', good: true, out: 'Much safer. Live posts tell everyone the house is empty and where you are.' },
        { t: 'Post it now with the location', good: false, out: 'Strangers commented with the crew\'s exact location. Morale dipped and everyone worried about home.', fx: { morale: -12 } },
      ], lesson: 'Share trips after you return and limit who can see your location.' },
    { id: 'mfa', title: 'Surprise MFA Prompt', icon: '🔐',
      text: 'Byte\'s phone keeps buzzing: "Approve sign-in?" Nobody is trying to log in.',
      choices: [
        { t: 'Deny it and change the password, someone has it', good: true, out: 'Exactly. Repeated prompts mean an attacker has the password and hopes you\'ll tap Approve.' },
        { t: 'Approve to make it stop', good: false, out: 'The attacker got in and sent phishing emails from Byte\'s account.', fx: { sec: -20, morale: -5 } },
      ], lesson: 'Never approve a sign-in you didn\'t start. Change your password and report it.' },
    { id: 'rental', title: 'Rental Car Return', icon: '🚗',
      text: 'Returning a rental car, Echo notices the infotainment system still lists their phone, contacts and recent trips.',
      choices: [
        { t: 'Delete the phone pairing and personal data before returning it', good: true, out: 'Well done. The next renter won\'t see the crew\'s contacts and addresses.' },
        { t: 'Leave it, the rental company will handle it', good: false, out: 'The next renter could see contacts and home address. Spam calls start rolling in.', fx: { morale: -8, sec: -5 } },
      ], lesson: 'Clear paired phones and saved locations from rental and shared cars.' },
    { id: 'booking', title: 'Too-Good Lodging Deal', icon: '🛏',
      text: 'A listing offers a lakeside cabin for $40 a night, but only if you pay the host by wire transfer outside the booking site.',
      choices: [
        { t: 'Book only through the platform\'s own payment system', good: true, out: 'Smart. Off-platform payment requests are a classic rental scam.' },
        { t: 'Wire the money for the deal', good: false, out: 'The cabin didn\'t exist. The money was gone and the crew slept in the van.', fx: { cash: -150, morale: -10 } },
      ], lesson: 'Keep bookings and payments on the official platform.' },
    { id: 'bt', title: 'Unknown Bluetooth Request', icon: '📡',
      text: 'At a busy truck stop, a pop-up asks to pair with "Speaker_X". Nobody here owns a speaker.',
      choices: [
        { t: 'Decline, and turn Bluetooth off when not in use', good: true, out: 'Good habit. Unknown pairing requests should always be declined.' },
        { t: 'Accept to see what it is', good: false, out: 'The device spammed the phone and tried to send files.', fx: { sec: -10 } },
      ], lesson: 'Decline pairing requests you don\'t expect and keep Bluetooth off when not needed.' },
    { id: 'deepfake', title: 'Voice Message From "The Boss"', icon: '🎙',
      text: 'A voicemail that sounds exactly like Patch\'s manager asks for an urgent wire to a new vendor before end of day.',
      choices: [
        { t: 'Call the manager back on their known number to confirm', good: true, out: 'Right. Voices can be cloned with AI from short clips.' },
        { t: 'Do the wire, it really sounded like them', good: false, out: 'It was an AI voice clone. The company lost money and Patch spent the night on calls.', fx: { morale: -10, health: -10 } },
      ], lesson: 'Verify urgent money requests through a second channel, even if the voice sounds real.' },
    { id: 'update', title: 'Hotel Wi-Fi "Update"', icon: '⬇️',
      text: 'After joining hotel Wi-Fi, a pop-up says the browser is out of date and offers a download.',
      choices: [
        { t: 'Close it and update only through the device\'s own settings or app store', good: true, out: 'Correct. Fake update pop-ups are a common malware trick.' },
        { t: 'Download the update', good: false, out: 'The "update" was malware.', fx: { sec: -20 } },
      ], lesson: 'Update software only from the device settings or official app store.' },
  ];

  // Light trail flavor (no quiz).
  const TRAIL_EVENTS = [
    { title: 'Flat Tire', icon: '🛞', text: 'A flat tire costs the crew half a day.', fx: { days: 1, supplies: -2 } },
    { title: 'Legendary Diner', icon: '🥧', text: 'A roadside diner serves the best pie in the state. Morale soars!', fx: { morale: 10, cash: -20 } },
    { title: 'Thunderstorm', icon: '⛈', text: 'A storm rolls in. The crew waits it out.', fx: { days: 1 } },
    { title: 'Helpful Locals', icon: '🤝', text: 'Friendly locals share snacks and travel tips.', fx: { supplies: 6, morale: 5 } },
    { title: 'Scenic Overlook', icon: '🌄', text: 'The crew stops at an overlook for photos. Everyone feels refreshed.', fx: { morale: 8 } },
    { title: 'Wrong Turn', icon: '🧭', text: 'A wrong turn adds a detour.', fx: { days: 1, supplies: -3 } },
  ];

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const season = (m) => (m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'fall');

  window.TRAIL_DATA = { ROUTES, HOLIDAYS, CYBER_EVENTS, TRAIL_EVENTS, MONTHS, season };
})();
