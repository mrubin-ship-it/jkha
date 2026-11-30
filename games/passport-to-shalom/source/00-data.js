'use strict';
/* =====================================================================
   DATA
   Every name, relationship, place, friend, enemy and "thing we did"
   below was written by the students of Navi 7B2 in their Canva
   "Student passport booklet" pages. Spelling is tidied; nothing is added
   from any other source. Lines the game adds itself are kept separately
   in `adds` and are shown as "added in the game".
   ===================================================================== */

const SIDES = {
  shaul: { en: 'Beit Shaul', he: 'בית שאול', color: '#F97421', dark: '#b34d0c' },
  dovid: { en: 'Beit Dovid', he: 'בית דוד', color: '#3D8BFF', dark: '#1f56b3' },
  bridge: { en: 'Between the two sides', he: '', color: '#B48CF2', dark: '#6d46b3' }
};

const PLACES = {
  beitShaul:  { en: 'Beit Shaul',        he: 'בית שאול',    x: 735,  z: -440, r: 34 },
  machanayim: { en: 'Machanayim',        he: 'מחנים',       x: 640,  z: -430, r: 46 },
  camp:       { en: 'Camp of Shaul',     he: 'מחנה שאול',   x: 575,  z: -408, r: 40 },
  bitron:     { en: 'Bitron',            he: 'בתרון',       x: 426,  z: -362, r: 36 },
  yarden:     { en: 'Yarden',            he: 'ירדן',        x: 315,  z: -330, r: 30 },
  paltiel:    { en: 'House of Paltiel',  he: 'בית פלטיאל',  x: 130,  z: -250, r: 30 },
  givon:      { en: 'Givon',             he: 'גבעון',       x: -200, z: -330, r: 80 },
  pool:       { en: 'The Pool',          he: 'ברכה',        x: -200, z: -330, r: 30 },
  mountain:   { en: 'Top of a Mountain', he: 'ראש ההר',     x: -60,  z: -520, r: 22 },
  bachurim:   { en: 'Bachurim',          he: 'בחורים',      x: 60,   z: -20,  r: 40 },
  beitLechem: { en: 'Beit Lechem',       he: 'בית לחם',     x: -80,  z: 330,  r: 46 },
  chevron:    { en: 'Chevron',           he: 'חברון',       x: -230, z: 700,  r: 105 },
  beitDovid:  { en: 'Beit Dovid',        he: 'בית דוד',     x: -170, z: 790,  r: 34 },
  yavesh:     { en: 'Yavesh Gilad',      he: 'יבש גלעד',    x: 620,  z: -780, r: 44 }
};

/* look: colours for the 3D figure. Men wear a kippah and tzitzit;
   women wear a head covering and a long robe. */
const CHARS = {
  ritzpah: {
    en: 'Ritzpah bat Aya', short: 'Ritzpah', he: 'רצפה בת איה', role: 'Pilegesh · פלגש', side: 'shaul', mount: 'donkey',
    look: { female: true, skin: '#d7a57c', robe: '#6f7f3c', trim: '#F97421', scarf: '#f0e4c8', mantle: '#8d9a52' },
    passport: {
      family: [['Shaul', 'Husband'], ['Ish-boshet', 'King / stepson'], ['Avner', 'Army general']],
      places: ['chevron', 'beitShaul', 'beitDovid'],
      friends: ['Avner', 'Ish-boshet', 'Shaul'], enemies: [],
      did: ['She was the second wife of Shaul, married Avner after Shaul died, and was the stepmom of Ish-boshet the king.']
    },
    adds: 'Brought Avner and Ish-boshet back together.'
  },
  ishboshet: {
    en: 'Ish-boshet', short: 'Ish-boshet', he: 'איש בשת', role: 'King', side: 'shaul', mount: 'mule',
    look: { skin: '#e2b48d', hair: '#3a2a1d', beard: true, robe: '#d9661f', robeLen: 'long', sash: '#f3d27a', trim: '#f3d27a', cloak: '#8f3b12', crown: true, kippah: '#5b2a10', rim: '#f3d27a' },
    passport: {
      family: [['Shaul', 'Father'], ['Achinoam', 'Mother'], ['Yonatan', 'Brother'], ['Michal', 'Sister']],
      places: ['paltiel', 'camp'],
      friends: [], enemies: ['Avner'],
      did: []
    },
    adds: 'Rode to the House of Paltiel and sent a message of peace with his sister Michal.'
  },
  paltiel: {
    en: 'Paltiel', short: 'Paltiel', he: 'פלטיאל', role: 'Guardian of Michal', side: 'bridge', mount: null,
    look: { skin: '#c98f62', hair: '#4a3320', beard: true, robe: '#7d6b3f', robeLen: 'mid', sash: '#d8c08a', kippah: '#3f5d3a', rim: '#e8dcb8' },
    passport: {
      family: [['Michal', 'She was given to him, but she was already married']],
      places: ['bachurim'],
      friends: ['Dovid', 'Michal'], enemies: ['Shaul'],
      did: ['He was going to marry Michal, but he didn’t, because she was already married.']
    },
    adds: 'Guarded Michal on the road as far as Bachurim.'
  },
  michal: {
    en: 'Michal', short: 'Michal', he: 'מיכל', role: 'Daughter of Shaul · wife of Dovid', side: 'bridge', mount: 'camel',
    look: { female: true, skin: '#e0b089', robe: '#6a3fa0', trim: '#e3b448', scarf: '#efe6fa', mantle: '#8a63bd', circlet: true },
    passport: {
      family: [['Dovid', 'Husband'], ['Shaul', 'Father'], ['Ish-boshet', 'Brother'], ['Paltiel ben Layish', 'Guardian']],
      places: ['meet:ishboshet', 'meet:dovid', 'note:gilad'],
      friends: ['Dovid', 'Ish-boshet'], enemies: [],
      did: []
    },
    adds: 'Carried her brother’s message from Ish-boshet to Dovid.'
  },
  avner: {
    en: 'Avner', short: 'Avner', he: 'אבנר', role: 'Army general', side: 'shaul', mount: 'horse',
    look: { skin: '#c98f62', hair: '#2a2420', beard: true, robe: '#c9571a', robeLen: 'short', armor: '#8a8f98', cloak: '#b5471a', sash: '#F97421', kippah: '#1f1c1a', rim: '#F97421' },
    passport: {
      family: [['Ner', 'Father'], ['Ritzpah', 'Wife']],
      places: ['pool', 'givon', 'chevron', 'machanayim'],
      friends: ['Dovid', 'Ish-boshet'], enemies: ['Yoav', 'Asahel', 'Dovid', 'Ish-boshet'],
      did: []
    },
    adds: 'Rode from Machanayim to Chevron and became Dovid’s friend.'
  },
  avishai: {
    en: 'Avishai', short: 'Avishai', he: 'אבישי', role: 'Brother of Yoav', side: 'dovid', mount: 'horse',
    look: { skin: '#d7a57c', hair: '#3b2a1a', beard: true, robe: '#6fa3e8', robeLen: 'short', armor: '#8b5a2b', sash: '#3D8BFF', kippah: '#f4f1e8', rim: '#3D8BFF' },
    passport: {
      family: [['Yoav', 'Brother'], ['Asahel', 'Brother'], ['Dovid', 'Uncle'], ['Tzeruyah', 'Mother'], ['Michal', 'Aunt']],
      places: ['beitLechem', 'givon', 'mountain', 'machanayim', 'bitron', 'yarden'],
      friends: ['Yoav', 'Dovid', 'Asahel', 'Tzeruyah'], enemies: ['Avner', 'Avner’s soldiers'],
      did: ['Me and my brothers went against Avner, and I witnessed my brother (Yoav) blow the shofar.']
    },
    adds: 'Collected all six stamps and called Avner’s soldiers to the pool.'
  },
  yoav: {
    en: 'Yoav', short: 'Yoav', he: 'יואב', role: 'The army general', side: 'dovid', mount: 'horse',
    look: { skin: '#c98f62', hair: '#2b211a', beard: true, robe: '#2f5fb5', robeLen: 'short', armor: '#b98a3c', cloak: '#8c2f23', sash: '#3D8BFF', kippah: '#1d3a73', rim: '#f4f1e8' },
    passport: {
      family: [['Avishai', 'Brother'], ['Asahel', 'Brother'], ['Dovid', 'Uncle'], ['Tzeruyah', 'Mom'], ['Yishai', 'Grandfather ?'], ['Michal', 'Aunt ?']],
      places: ['givon', 'chevron', 'pool'],
      friends: ['Avishai', 'Asahel'], enemies: ['Dovid', 'Avner'],
      did: ['Was the army general.', 'Made “peace” with Avner.', 'Started to hate Dovid.']
    },
    adds: 'Made peace with Avner at the pool. No quotation marks this time.'
  },
  dovid: {
    en: 'Dovid HaMelech', short: 'Dovid', he: 'דוד המלך', role: 'King', side: 'dovid', mount: 'mule',
    look: { skin: '#dba87d', hair: '#8a3b1d', beard: true, robe: '#2456b8', robeLen: 'long', sash: '#e3b448', trim: '#e3b448', cloak: '#9c2630', crown: true, kippah: '#f4f1e8', rim: '#e3b448' },
    passport: {
      family: [['Amnon', 'Son'], ['Kilav', 'Son'], ['Achinoam', 'Wife'], ['Avigayil', 'Wife'], ['Avshalom', 'Son'], ['Adoniyah', 'Son']],
      places: ['yavesh', 'chevron'],
      friends: ['Michal', 'Yoav', 'Asahel'], enemies: ['Avner', 'Ish-boshet'],
      did: ['I had six kids.', 'I have 6 or more wives.', 'I was BFFs with Yonatan.', 'I am king.', 'My dad is Yishai.', 'Shaul tried to kill me, but he was not successful.']
    },
    adds: 'Gathered both sides at the pool in the center of Givon.'
  }
};

const ORDER = ['ritzpah', 'ishboshet', 'paltiel', 'michal', 'avner', 'avishai', 'yoav', 'dovid'];

/* The five feuds, each read straight off the Friends & Enemies pages. */
const FEUDS = [
  { id: 'f1', a: 'ishboshet', b: 'avner', label: 'Ish-boshet & Avner',
    src: 'Ish-boshet’s passport lists one enemy: Avner. Avner wrote Ish-boshet under Friends and under Enemies.' },
  { id: 'f2', a: 'dovid', b: 'ishboshet', label: 'Dovid & Ish-boshet',
    src: 'Dovid’s passport lists Ish-boshet under Enemies. Michal lists both of them as friends.' },
  { id: 'f3', a: 'dovid', b: 'avner', label: 'Dovid & Avner',
    src: 'Dovid’s passport lists Avner under Enemies. Avner wrote Dovid under Friends and under Enemies.' },
  { id: 'f4', a: 'yoav', b: 'avner', label: 'Yoav & Avner',
    src: 'Yoav and Avner list each other under Enemies. Avishai lists Avner and Avner’s soldiers.' },
  { id: 'f5', a: 'yoav', b: 'dovid', label: 'Yoav & Dovid',
    src: 'Yoav’s passport lists Dovid under Enemies. Avishai lists both of them as friends.' }
];

/* Which passport name (as the boys wrote it) belongs to which character id. */
const NAME_TO_ID = { 'Dovid': 'dovid', 'Avner': 'avner', 'Yoav': 'yoav', 'Ish-boshet': 'ishboshet', 'Michal': 'michal', 'Ritzpah': 'ritzpah', 'Avishai': 'avishai', 'Paltiel': 'paltiel', 'Paltiel ben Layish': 'paltiel' };

const STAMP_LABELS = { 'meet:ishboshet': { en: 'Ish-boshet', he: 'איש בשת' }, 'meet:dovid': { en: 'Dovid', he: 'דוד' }, 'note:gilad': { en: 'Beit Gilad', he: '', note: true } };
function stampLabel(key) { return PLACES[key] || STAMP_LABELS[key] || { en: key, he: '' }; }
const ALL_STAMPS = Object.keys(PLACES).concat(['meet:ishboshet', 'meet:dovid']);

/* =====================================================================
   PASSPORT CHECKS — the questions characters ask each other.
   Every answer is written on one of the class's Canva passport pages.
   page: which page holds the answer. src: whose passport, when it is not
   the passport of the character the question is about.
   Lines a student wrote with a question mark (Yoav's "Grandfather ?") are left out.
   ===================================================================== */
const FACTS = {
  ritzpah: [
    { id: 'r1', page: 'family', q: 'Who is Ritzpah’s husband?', a: 'Shaul', w: ['Dovid', 'Paltiel', 'Yoav'] },
    { id: 'r2', page: 'name', q: 'What does Ritzpah’s passport say she is?', a: 'Pilegesh (פלגש)', w: ['Army general', 'King', 'Guardian'] },
    { id: 'r3', page: 'friends', q: 'How many enemies did Ritzpah write in her passport?', a: 'None', w: ['One', 'Two', 'Three'] },
    { id: 'r4', page: 'friends', q: 'Which of these is NOT one of Ritzpah’s friends?', a: 'Yoav', w: ['Avner', 'Ish-boshet', 'Shaul'] },
    { id: 'r5', page: 'places', q: 'Which place is stamped in Ritzpah’s passport?', a: 'Beit Dovid', w: ['Bachurim', 'Bitron', 'Yavesh Gilad'] },
    { id: 'r6', page: 'family', q: 'What is Ish-boshet to Ritzpah, on her Family page?', a: 'King and stepson', w: ['Brother', 'Father', 'Guardian'] }
  ],
  ishboshet: [
    { id: 'i1', page: 'family', q: 'Who is Ish-boshet’s father?', a: 'Shaul', w: ['Ner', 'Yishai', 'Layish'] },
    { id: 'i2', page: 'family', q: 'Who is Ish-boshet’s mother?', a: 'Achinoam', w: ['Tzeruyah', 'Avigayil', 'Michal'] },
    { id: 'i3', page: 'family', q: 'Who is Ish-boshet’s brother?', a: 'Yonatan', w: ['Avishai', 'Asahel', 'Avshalom'] },
    { id: 'i4', page: 'family', q: 'Who is Ish-boshet’s sister?', a: 'Michal', w: ['Tzeruyah', 'Avigayil', 'Ritzpah'] },
    { id: 'i5', page: 'friends', q: 'Ish-boshet’s passport has one name under Enemies. Whose?', a: 'Avner', w: ['Yoav', 'Paltiel', 'Avishai'] },
    { id: 'i6', page: 'places', q: 'Which two places are stamped in Ish-boshet’s passport?', a: 'Camp of Shaul and House of Paltiel', w: ['Chevron and Beit Lechem', 'Givon and the Yarden', 'Bachurim and Bitron'] }
  ],
  paltiel: [
    { id: 'p1', page: 'places', q: 'Paltiel’s passport has only one stamp. Where?', a: 'Bachurim', w: ['Chevron', 'Givon', 'Machanayim'] },
    { id: 'p2', page: 'friends', q: 'Who is on Paltiel’s Enemies list?', a: 'Shaul', w: ['Dovid', 'Michal', 'Ish-boshet'] },
    { id: 'p3', page: 'friends', q: 'Which two friends does Paltiel list?', a: 'Dovid and Michal', w: ['Shaul and Avner', 'Yoav and Avishai', 'Ritzpah and Ner'] },
    { id: 'p4', page: 'family', q: 'Who is the only person on Paltiel’s Family page?', a: 'Michal', w: ['Ritzpah', 'Tzeruyah', 'Avigayil'] },
    { id: 'p5', page: 'family', src: 'michal', q: 'What does Michal’s passport call Paltiel?', a: 'Her guardian', w: ['Her brother', 'Her father', 'Her husband'] },
    { id: 'p6', page: 'did', q: 'Paltiel was going to marry Michal. Why didn’t he, says his passport?', a: 'She was already married', w: ['Her father said no', 'He had to go to war', 'He moved to Givon'] }
  ],
  michal: [
    { id: 'm1', page: 'family', q: 'Who is Michal’s husband?', a: 'Dovid', w: ['Paltiel', 'Avner', 'Yoav'] },
    { id: 'm2', page: 'family', q: 'Who is Michal’s father?', a: 'Shaul', w: ['Yishai', 'Ner', 'Layish'] },
    { id: 'm3', page: 'family', q: 'Who is Michal’s brother?', a: 'Ish-boshet', w: ['Yoav', 'Avishai', 'Amnon'] },
    { id: 'm4', page: 'family', q: 'Who is Michal’s guardian?', a: 'Paltiel', w: ['Avner', 'Yoav', 'Ish-boshet'] },
    { id: 'm5', page: 'friends', q: 'Which two friends are on Michal’s passport?', a: 'Dovid and Ish-boshet', w: ['Avner and Yoav', 'Ritzpah and Shaul', 'Avishai and Asahel'] },
    { id: 'm6', page: 'friends', q: 'How many enemies did Michal write in her passport?', a: 'None', w: ['One', 'Two', 'Three'] }
  ],
  avner: [
    { id: 'a1', page: 'family', q: 'Who is Avner’s father?', a: 'Ner', w: ['Shaul', 'Yishai', 'Layish'] },
    { id: 'a2', page: 'name', q: 'Two passports say “army general”. Whose?', a: 'Avner and Yoav', w: ['Dovid and Ish-boshet', 'Avishai and Paltiel', 'Michal and Ritzpah'] },
    { id: 'a3', page: 'friends', q: 'Avner wrote two names under Friends AND under Enemies. Which two?', a: 'Dovid and Ish-boshet', w: ['Yoav and Asahel', 'Ner and Ritzpah', 'Michal and Paltiel'] },
    { id: 'a4', page: 'friends', q: 'Which of these is on Avner’s Enemies list?', a: 'Yoav', w: ['Ner', 'Ritzpah', 'Paltiel'] },
    { id: 'a5', page: 'places', q: 'Which place is NOT stamped in Avner’s passport?', a: 'Bachurim', w: ['The pool', 'Givon', 'Machanayim'] }
  ],
  avishai: [
    { id: 'v1', page: 'family', q: 'Who are Avishai’s brothers?', a: 'Yoav and Asahel', w: ['Amnon and Avshalom', 'Yonatan and Ish-boshet', 'Ner and Layish'] },
    { id: 'v2', page: 'family', q: 'Who is Avishai’s mother?', a: 'Tzeruyah', w: ['Achinoam', 'Avigayil', 'Ritzpah'] },
    { id: 'v3', page: 'family', q: 'Who is Avishai’s uncle?', a: 'Dovid', w: ['Ner', 'Shaul', 'Paltiel'] },
    { id: 'v4', page: 'did', q: 'What did Avishai see his brother Yoav do?', a: 'Blow the shofar', w: ['Become king', 'Walk Michal to Bachurim', 'Cross the Yarden on a camel'] },
    { id: 'v5', page: 'places', q: 'How many places are stamped in Avishai’s passport?', a: 'Six', w: ['Two', 'Three', 'Four'] },
    { id: 'v6', page: 'friends', q: 'Who is on Avishai’s Enemies list?', a: 'Avner and Avner’s soldiers', w: ['Yoav and Dovid', 'Shaul and Ish-boshet', 'Tzeruyah and Asahel'] }
  ],
  yoav: [
    { id: 'y1', page: 'family', q: 'Who is Yoav’s mother?', a: 'Tzeruyah', w: ['Achinoam', 'Ritzpah', 'Avigayil'] },
    { id: 'y2', page: 'family', q: 'Who are Yoav’s brothers?', a: 'Avishai and Asahel', w: ['Amnon and Avshalom', 'Yonatan and Ish-boshet', 'Ner and Layish'] },
    { id: 'y3', page: 'family', q: 'Who is Yoav’s uncle?', a: 'Dovid', w: ['Ner', 'Shaul', 'Layish'] },
    { id: 'y4', page: 'did', q: 'On Yoav’s Things We Did page, one word is in quotation marks. Which?', a: '“peace”', w: ['“king”', '“general”', '“brother”'] },
    { id: 'y5', page: 'name', q: 'What does Yoav’s passport say he is?', a: 'The army general', w: ['The king', 'Guardian of Michal', 'A shepherd'] },
    { id: 'y6', page: 'friends', q: 'Whom did Yoav write under Enemies?', a: 'Dovid and Avner', w: ['Avishai and Asahel', 'Ner and Shaul', 'Michal and Paltiel'] },
    { id: 'y7', page: 'places', q: 'Which place is stamped in Yoav’s passport?', a: 'Chevron', w: ['Bachurim', 'Machanayim', 'Yavesh Gilad'] }
  ],
  dovid: [
    { id: 'd1', page: 'did', q: 'Who is Dovid’s father?', a: 'Yishai', w: ['Shaul', 'Ner', 'Layish'] },
    { id: 'd2', page: 'did', q: 'Who was Dovid BFFs with?', a: 'Yonatan', w: ['Avner', 'Yoav', 'Paltiel'] },
    { id: 'd3', page: 'family', q: 'Which of these is a wife of Dovid on his Family page?', a: 'Avigayil', w: ['Ritzpah', 'Tzeruyah'] },
    { id: 'd4', page: 'family', q: 'Which of these is one of Dovid’s sons?', a: 'Avshalom', w: ['Yonatan', 'Asahel', 'Ner'] },
    { id: 'd5', page: 'did', q: 'Who tried to kill Dovid, but was not successful?', a: 'Shaul', w: ['Avner', 'Yoav', 'Paltiel'] },
    { id: 'd6', page: 'places', q: 'Which two places are stamped in Dovid’s passport?', a: 'Yavesh Gilad and Chevron', w: ['Bachurim and Bitron', 'Givon and the Yarden', 'Machanayim and Beit Lechem'] },
    { id: 'd7', page: 'friends', q: 'Whom did Dovid write under Enemies?', a: 'Avner and Ish-boshet', w: ['Yoav and Asahel', 'Michal and Paltiel', 'Shaul and Ner'] }
  ]
};
const FACT_BY_ID = {}; for (const k in FACTS) FACTS[k].forEach((f) => { f.about = k; FACT_BY_ID[f.id] = f; });
const PAGE_NAMES = { name: 'Name', family: 'Family', places: 'Places We Visited', friends: 'Friends & Enemies', did: 'Things We Did' };
