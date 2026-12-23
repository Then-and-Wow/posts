// Week 2 (4 Jan 2027): everyday things with surprising origins.
const F = '<div class="pill">Follow @thenandwowhistory</div>';
const TAGS = '#history #historyfacts #didyouknow';
const guessQ = 'Which came first: the fax machine or the telephone?';
const count = (n) => [0.8, `<div class="kicker">Guess first</div><h3>${guessQ}</h3><div class="cd">${n}</div>`, 'count'];
const claim = (n, t) => `<div class="label">Claim ${n} of 3</div><div class="card"><h2>${t}</h2></div><p class="big">True or false? Swipe.</p>`;
const myth = (n, t) => [2.6, `<div class="label">Myth vs fact · ${n} of 3</div><div class="tag">Myth</div><h2>${t}</h2>`, 'myth'];
const fact = (n, t) => [4.4, `<div class="label">Myth vs fact · ${n} of 3</div><div class="tag f">Fact</div><p class="big">${t}</p>`, 'fact'];
const ST = '<div class="kicker">Same time in history</div>';

module.exports = {
  theme: 'Origins &amp; oddities',
  week: 'Everyday things, surprising origins',
  month: 'jan',
  posts: [
    {
      slug: 'did-you-know', source: 'plan', hook: 'personal', topic: 'food-drink', date: '2027-01-04', time: '19:00', format: 'Did you know?',
      title: 'Did you know? The sandwich is named after an earl', kind: 'post',
      slides: [
        '<div class="kicker">Did you know?</div><h1>Your lunch is named after an earl.</h1><p class="big">And the famous story about him may be gossip.</p>',
        '<h2>Meet John Montagu, 4th Earl of Sandwich.</h2><p>An 18th-century politician who ran the Royal Navy. Sandwich is a real town in Kent.</p>',
        '<h2>The famous story: he was gambling.</h2><p>He supposedly refused to leave the card table for dinner, so he asked for beef between slices of bread and played on.</p>',
        '<h2>It comes from a French travel writer.</h2><p>Pierre-Jean Grosley visited London in 1765 and put the tale in his book about the city. He was passing on gossip.</p>',
        '<h2>His biographer has a duller theory.</h2><p>N.A.M. Rodger thinks the earl was more likely eating at his desk. He was a busy man, and not a big gambler by the standards of his day.</p>',
        '<div class="num" style="font-size:250px">1762</div><h3>The word was already in use.</h3><p>That year the historian Edward Gibbon wrote in his journal about gentlemen in a London club eating "a Sandwich".</p>',
        `<h1>So: card table or desk?</h1><p>People ate bread with fillings long before the earl. He just got the name. Which story do you believe?</p>${F}`,
      ],
      caption: `Your lunch is named after an earl. 🥪\n\nJohn Montagu, 4th Earl of Sandwich, supposedly wouldn't leave the card table to eat. But that story comes from a French travel writer repeating London gossip. His biographer thinks he was more likely working at his desk.\n\nCard table or desk: which do you believe? 👇\n\nSources: N.A.M. Rodger, The Insatiable Earl (1993); History.com; Wordorigins.org; Word Histories.\n\n${TAGS} #foodhistory #britishhistory`,
    },
    {
      slug: 'guess-first', source: 'plan', hook: 'question', topic: 'technology', date: '2027-01-05', time: '19:00', format: 'Guess first',
      title: 'Guess first: fax machine or telephone?', kind: 'reel',
      frames: [
        [3, `<div class="kicker">Guess first</div><h1>${guessQ}</h1><p class="big">Answer in 3 seconds.</p>`, 'q'],
        count(3), count(2), count(1),
        [5.5, '<div class="kicker">Answer</div><h1 class="xl">The fax.</h1><p class="big">Scottish inventor Alexander Bain patented an early version in 1843.</p><p>Bell\'s telephone patent came 33 years later, in 1876.</p>', 'reveal'],
      ],
      music: { kind: 'guess', seed: 105 },
      caption: `The fax machine is older than the telephone. 📠\n\nIn 1843, Scottish inventor Alexander Bain patented a way to copy an image down a telegraph wire, using clockwork pendulums to scan it line by line. Alexander Graham Bell's telephone patent came in 1876. Bain's machine was an early ancestor of the office fax, not a finished product.\n\nDid you get it before the answer? Be honest 👇\n\nSources: EBSCO Research Starters, "Alexander Bain"; ITPro, "Fax machine patented"; Hackaday, "Faxing in 1843".\n\n${TAGS} #inventions #historytrivia`,
    },
    {
      slug: 'true-or-false', source: 'plan', hook: 'challenge', topic: 'everyday-life', date: '2027-01-06', time: '19:00', format: 'True or false?',
      title: 'True or false? Everyday things', kind: 'post',
      slides: [
        '<div class="kicker">True or false?</div><h1>3 everyday things. Only one claim is false.</h1><p class="big">Keep score, then swipe.</p>',
        claim(1, 'Tomato pills were once sold as medicine.'),
        '<div class="label">Claim 1 of 3</div><div class="stamp">True</div><p>In 1834 an American doctor, John Cook Bennett, began promoting tomatoes as a cure for all sorts of illnesses. By 1837 "tomato pills" were on sale.</p><p class="big">Some were found to contain no tomato.</p>',
        claim(2, 'Bubble wrap was invented to protect parcels.'),
        '<div class="label">Claim 2 of 3</div><div class="stamp f">False</div><p>In 1957, two engineers in New Jersey were trying to make textured wallpaper. It didn\'t catch on. Neither did using it to insulate greenhouses.</p><p class="big">Packaging came later.</p>',
        claim(3, 'The £ sign is really a letter L.'),
        '<div class="label">Claim 3 of 3</div><div class="stamp">True</div><p>It stands for "libra", the Latin word for a pound in weight. The line through it marks it as an abbreviation.</p>',
        `<h1>How many did you get?</h1><p>Comment your score out of 3, then send this to someone and see if they beat it.</p>${F}`,
      ],
      caption: `True or false? Three everyday things, and only one claim is false. 🤔\n\nKeep score as you swipe, then comment your score out of 3. No googling.\n\nSources: JSTOR Daily and Mental Floss (tomato pills); Smithsonian Magazine and Mental Floss (bubble wrap); Bank of England (the £ sign).\n\n${TAGS} #trueorfalse #historytrivia`,
    },
    {
      slug: 'same-time', source: 'plan', hook: 'contrast', topic: 'technology', date: '2027-01-07', time: '19:00', format: 'Same time in history',
      title: 'Same time in history: the first transatlantic phone service', kind: 'reel',
      frames: [
        [3.6, `${ST}<h1>100 years ago today, New&nbsp;York rang London.</h1><p class="big">It opened the first transatlantic phone service.</p>`, 'intro'],
        [1.8, `${ST}<h1>You could phone across an ocean…</h1>`, 'twist1'],
        [2, `${ST}<h1>…but not buy sliced bread.</h1>`, 'twist2'],
        [5.6, `${ST}<h2>Machine-sliced bread went on sale in 1928.</h2><p class="big">The phone service opened on 7&nbsp;January 1927. Three minutes cost $75.</p>`, 'explain'],
      ],
      music: { kind: 'sametime', seed: 107 },
      caption: `100 years ago today, you could phone New York from London. You just couldn't buy a sliced loaf. 📞🍞\n\nOn 7 January 1927, the head of the American phone company AT&T rang the head of the British Post Office to open the first transatlantic phone service. The call crossed the ocean by radio. Three minutes cost $75, or about £15 at the time.\n\nMachine-sliced bread first went on sale in Missouri in July 1928.\n\nWho would you have rung? 👇\n\nSources: IEEE Communications Society; History.com; Rugby Radio Station history; Smithsonian Magazine (sliced bread).\n\n${TAGS} #onthisday #1920s`,
    },
    {
      slug: 'dark-side', source: 'plan', hook: 'grim', topic: 'art-culture', date: '2027-01-08', time: '19:00', format: 'The dark side',
      title: 'The dark side: paint made from mummies', kind: 'post',
      slides: [
        '<div class="kicker">The dark side</div><h1>Artists used to paint with ground-up mummies.</h1>',
        '<h2>The colour was called mummy brown.</h2><p>A brown used by artists in Europe from around the 16th century. The name wasn\'t a joke.</p>',
        '<h2>It began in the medicine cabinet.</h2><p>Europeans had been swallowing powdered mummy as a remedy for centuries. Apothecaries who sold it often mixed paints as well.</p>',
        '<h2>These were people.</h2><p>Bodies were taken from Egyptian tombs, shipped to Europe and ground up with pitch and myrrh.</p>',
        '<h2>Not every artist knew.</h2><p>The story goes that when the painter Edward Burne-Jones found out what was in his tube, he buried it in his garden.</p>',
        '<div class="num" style="font-size:250px">1964</div><h3>The supply runs out.</h3><p>The London paint maker C. Roberson said it had only "a few odd limbs" left, and not enough to make any more paint.</p>',
        '<h2>Sources</h2><ul class="src"><li>Smithsonian Magazine: "Ground Up Mummies Were Once an Ingredient in Paint"</li><li>Art UK: "The corpse on the canvas: the story of mummy brown paint"</li><li>JSTOR Daily: "When Artists Painted with Real Mummies"</li><li>National Geographic: "Europe\'s morbid ‘mummy craze’ has been an obsession for centuries"</li></ul>',
        `<h1>Should galleries tell you?</h1><p class="big">Some old paintings may still contain it. Would you want to know? Tell us in the comments.</p>${F}`,
      ],
      caption: `For centuries, artists painted with a brown made from ground-up Egyptian mummies.\n\nIt was called mummy brown. In 1964 a London paint maker said it had run out of mummies to make it with. Swipe for how human remains ended up on the palette.\n\nShould galleries label paintings that may contain it? 👇\n\nSources: Smithsonian Magazine; Art UK; JSTOR Daily; National Geographic.\n\n${TAGS} #arthistory #ancientegypt`,
    },
    {
      slug: 'myth-vs-fact', source: 'plan', hook: 'myth', topic: 'everyday-life', date: '2027-01-09', time: '19:00', format: 'Myth vs fact',
      title: 'Myth vs fact: everyday origins', kind: 'reel',
      frames: [
        myth(1, 'Thomas Crapper invented the toilet.'),
        fact(1, 'Sir John Harington described a flushing toilet in 1596, centuries earlier. Crapper was a Victorian plumber who patented improvements.'),
        myth(2, '"Ring a Ring o\' Roses" is about the plague.'),
        fact(2, 'There\'s no evidence for it. The rhyme doesn\'t show up in print until the 1800s, around 200 years after the Great Plague.'),
        myth(3, 'Fortune cookies come from China.'),
        fact(3, 'They probably began in Japan. A Japanese book from 1878 shows them being made. Immigrants took them to California.'),
      ],
      music: { kind: 'myth', seed: 109 },
      caption: `Three everyday myths, busted in about 20 seconds. ⏱️\n\n1. Thomas Crapper didn't invent the toilet. Sir John Harington described a flushing one in 1596.\n2. "Ring a Ring o' Roses" and the plague? Folklorists have found no evidence.\n3. Fortune cookies probably started in Japan, not China.\n\nWhich one did you believe? 👇\n\nSources: Science Museum and Snopes (Crapper); Library of Congress (the rhyme); Smithsonian Magazine and History.com (fortune cookies).\n\n${TAGS} #mythbusting #historytrivia`,
    },
  ],
};
