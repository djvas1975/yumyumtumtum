// Made-up cookbooks with a known right answer for every recipe, in the layouts real cookbooks use. Everything here is invented
// (nobody's book is copied), so it can live in a public repo. The traps are the things that have gone wrong or could:
// a heading over an item with no amount ("For garnish:"), closing words ("Enjoy!"), a paragraph about the dish, an
// instruction hidden above the list, nutrition facts, can sizes, ranges, long lines that wrap, headings inside the directions.
'use strict';
const zlib = require('node:zlib');

// what: groups = [heading or '', items]; steps may hold {h:'heading'}; trap = a line that must be asked about or end up in the
// directions, never quietly put in the notes or lost
const R = [
  { title: 'Weeknight Carrot Stew', intro: 'Here is a cozy stew the whole table likes. The carrots are cooked along with the chicken, then shred the meat and serve it with bread.', serves: 4, time: 45,
    groups: [['', ['2 large carrots', '2 tablespoons butter', '1 1/2 pounds boneless, skinless chicken breasts', '3 cloves garlic, minced', '3 cups low-sodium chicken broth', 'Pinch of kosher salt', '1 bay leaf']], ['For garnish', ['Freshly chopped parsley']]],
    steps: ['Peel the carrots and slice them into coins.', 'Melt the butter in a large pot on medium heat.', 'Add the garlic and cook for thirty seconds until fragrant.', 'Add the chicken, broth, salt and bay leaf. Simmer for 25 minutes.', 'Shred the chicken with two forks and stir it back in. Garnish with the parsley.'], end: 'Enjoy!', nutrition: 'Nutritional Information: 359.2 calories, 29 g protein, 23.5 g carbohydrate, 15.8 g fat' },
  { title: 'Green Chile Pork', serves: 6, time: 195,
    groups: [['', ['3 pounds pork shoulder, cut into 2-inch chunks', '1 tablespoon kosher salt', '2 teaspoons ground cumin', '1 (15-ounce) can green enchilada sauce', '2 to 3 jalapeños, sliced', '1 white onion, quartered']], ['To serve', ['Warm corn tortillas', 'Lime wedges']]],
    steps: ['Season the pork with the salt and cumin.', 'Put the pork, sauce, jalapeños and onion in a Dutch oven.', 'Cover and cook at 300°F for 3 hours, until the pork is tender.', 'Shred the pork and serve it in the tortillas with the lime wedges.'], note: 'The pork keeps in the refrigerator for three days.' },
  { title: 'Skillet Cornbread', serves: 8, time: 35,
    groups: [['', ['1 1/2 cups yellow cornmeal', '1/2 cup all-purpose flour', '1 tablespoon baking powder', '1 teaspoon salt', '2 eggs', '1 1/4 cups buttermilk', '6 tablespoons butter, melted']]],
    steps: ['Heat the oven to 425°F with a 10-inch skillet inside.', 'Whisk the cornmeal, flour, baking powder and salt together.', 'Beat the eggs with the buttermilk and stir them into the dry mix.', 'Pour the butter into the hot skillet, then the batter. Bake for 20 minutes.', 'Cool for 10 minutes before slicing.'] },
  { title: 'Lemon Garlic Shrimp', intro: 'A fast dinner for a night when nobody wants to cook. The sauce comes together while the shrimp rest, and it is good over rice or pasta.', serves: 4, time: 20,
    groups: [['For the shrimp', ['1 pound large shrimp, peeled', '1 tablespoon olive oil', '1/2 teaspoon smoked paprika']], ['For the sauce', ['4 tablespoons butter', '4 cloves garlic, minced', '1/4 cup lemon juice', 'Salt and pepper, to taste']]],
    steps: ['Toss the shrimp with the oil and paprika.', 'Cook the shrimp in a hot skillet for 2 minutes per side. Move them to a plate.', 'Melt the butter in the same skillet and cook the garlic for 1 minute.', 'Stir in the lemon juice, then return the shrimp and season to taste.'], end: 'Serve and enjoy!' },
  { title: 'Overnight Bean Pot', trap: 'Soak the beans in plenty of cold water overnight before you start.', serves: 6, time: 120,
    groups: [['', ['1 pound dried pinto beans', '1 onion, chopped', '2 slices bacon, chopped', '6 cups water', '2 teaspoons salt']]],
    steps: ['Drain the beans and rinse them well.', 'Cook the bacon and onion in a heavy pot until browned.', 'Add the beans and water. Simmer for 2 hours.', 'Stir in the salt at the end.'] },
  { title: 'Sheet Pan Fajitas', serves: 4, time: 40,
    groups: [['', ['1 1/2 pounds chicken thighs, cut into strips', '3 bell peppers, sliced', '1 red onion, sliced', '3 tablespoons olive oil', '1 tablespoon chili powder']], ['Toppings', ['Sour cream', 'Chopped cilantro', 'Sliced avocado']]],
    steps: ['Heat the oven to 425°F.', 'Toss the chicken, peppers and onion with the oil and chili powder on a sheet pan.', 'Roast for 25 minutes, stirring once.', 'Serve with the toppings.'], note: 'Leftovers are good in a quesadilla.' },
  { title: 'Apple Cinnamon Muffins', serves: 12, time: 35, makes: 'Makes 12 muffins',
    groups: [['For the batter', ['2 cups all-purpose flour', '3/4 cup sugar', '2 teaspoons baking powder', '1 teaspoon ground cinnamon', '1 cup milk', '1 egg', '1/3 cup vegetable oil', '2 apples, peeled and diced']], ['For the topping', ['2 tablespoons sugar', '1/2 teaspoon ground cinnamon']]],
    steps: ['Heat the oven to 400°F and line a muffin tin with papers.', 'Mix the flour, sugar, baking powder and cinnamon in a large bowl.', 'Whisk the milk, egg and oil together. Stir them into the flour mix just until combined.', 'Fold in the apples and fill the cups.', 'Mix the topping and sprinkle it over the muffins. Bake for 18 minutes.'], nutrition: 'Nutrition: 210 calories, 4 g protein, 33 g carbohydrate, 7 g fat' },
  { title: 'Beef and Barley Soup', intro: 'My neighbor brings this over every winter. It tastes even better on the second day, when the barley has thickened the broth.', serves: 8, time: 100,
    groups: [['', ['2 pounds beef chuck, cut into 1-inch cubes', '1 tablespoon vegetable oil', '2 stalks celery, sliced', '8 cups beef broth', '1 (14.5-ounce) can diced tomatoes', '3/4 cup pearl barley', '1 teaspoon dried thyme', 'Black pepper']]],
    steps: ['Brown the beef in the oil in a large pot.', 'Add the celery and cook for 5 minutes.', 'Add the broth, tomatoes, barley and thyme. Bring it to a boil.', 'Lower the heat and simmer for 75 minutes, until the beef is tender.', 'Season with black pepper.'], end: 'Bon appétit!' },
  { title: 'Roasted Red Salsa', serves: 6, time: 25, makes: 'Makes 2 cups',
    groups: [['', ['6 roma tomatoes', '1 small onion, quartered', '2 cloves garlic', '1 jalapeño', '1/2 cup cilantro', '1 tablespoon lime juice', '1/2 teaspoon salt']]],
    steps: ['Broil the tomatoes, onion, garlic and jalapeño for 10 minutes, turning once.', 'Blend everything with the cilantro, lime juice and salt.', 'Chill for 1 hour before serving.'] },
  { title: 'Baked Ziti with Sausage', serves: 8, time: 70,
    groups: [['', ['1 pound ziti', '1 pound Italian sausage, casings removed', '1 (24-ounce) jar marinara sauce', '15 ounces ricotta cheese', '1 egg', '2 cups shredded mozzarella cheese, plus more for the top if you like it extra cheesy']]],
    steps: [{ h: 'Make the filling' }, 'Boil the ziti for 2 minutes less than the package says. Drain it.', 'Brown the sausage and stir in the marinara.', 'Mix the ricotta with the egg.', { h: 'Bake it' }, 'Layer the ziti, ricotta, sauce and mozzarella in a baking dish.', 'Bake at 375°F for 30 minutes, until bubbly.', 'Let it rest for 10 minutes.'], warning: 'Do not leave the baked ziti out for more than 2 hours.' },
  // the list ends in foods with no amounts and no heading over them, a wrapped line starts with a time, and a food starts like a step
  { title: 'Grilled Corn Tacos', serves: 4, time: 30,
    groups: [['', ['4 ears corn', '2 tablespoons mayonnaise', '1/2 cup crumbled cotija cheese', '8 corn tortillas', '1 teaspoon ancho chili powder', 'Salt', 'Vegetable oil, for brushing', 'Lime wedges (optional)']]],
    steps: ['Brush the corn with oil, set it on a hot grill, cover it and cook 10 minutes or until tender, turning it often.', 'Cut the corn off the cobs.', 'Stir the corn with the mayonnaise, cheese and chili powder.', 'Warm the tortillas and fill them. Serve with the lime wedges.'] },
  { title: 'Brown Rice Bowls with Mushrooms', serves: 2, time: 25,
    groups: [['', ['2 cups cooked brown rice', '8 ounces mushrooms, sliced', '4 egg yolks', '1 tablespoon sesame oil', 'Black pepper']], ['For the sauce', ['2 tablespoons soy sauce', '1 teaspoon honey', 'Few sprigs cilantro, to garnish']]],
    steps: ['Cook the mushrooms in the sesame oil for 6 minutes.', 'Whisk the soy sauce and honey together.', 'Divide the rice between two bowls and top it with the mushrooms, egg yolks and sauce.', 'Finish with black pepper and the cilantro.'] },
  // something to do first, said like a description, and a warning with no full stop at the end of the list (ChatGPT's review of 3.0.0.7).
  // asks = lines printed as if they were ingredients: they have to be asked about, or be directions, and never be on the shopping list
  { title: 'Soft Dinner Rolls', trap: 'The dough should rest at room temperature until it doubles in size before continuing with the recipe.', serves: 8, time: 90, asks: ['Do not reuse the egg wash'],
    groups: [['', ['3 cups bread flour', '2 teaspoons yeast', '1 cup warm milk', '3 tablespoons butter, softened', '1 egg, beaten']]],
    steps: ['Mix the flour, yeast, milk and butter into a soft dough.', 'Shape the dough into 12 rolls.', 'Brush the rolls with the egg.', 'Bake at 375°F for 20 minutes, until golden.'] },  // a food with no amount whose name starts like a step, a line that could be a food or something to do, and a two-word step
  // (ChatGPT's review of 3.0.0.9)
  { title: 'Church Supper Chicken', serves: 6, time: 60, asks: ['Warm water'],
    groups: [['', ['3 cups cooked chicken, chopped', 'Cream of mushroom soup', '1 cup sour cream', '2 cups frozen peas', '1 1/2 cups crushed crackers']]],
    steps: ['Grease pan', 'Stir the chicken, soup, sour cream and peas together.', 'Spread it in the pan and cover it with the crackers.', 'Bake at 350°F for 45 minutes, until bubbly.'] },
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const FR = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓' };
const uni = s => s.replace(/(\d)\s+(1\/2|1\/4|3\/4|1\/3)(?!\d)/g, (m, a, f) => a + FR[f]).replace(/\b(1\/2|1\/4|3\/4|1\/3)(?!\d)/g, (m, f) => FR[f]);
const mt = m => m >= 60 ? Math.floor(m / 60) + ' hour' + (m >= 120 ? 's' : '') + (m % 60 ? ' ' + m % 60 + ' minutes' : '') : m + ' minutes';

// one recipe as HTML in a style: o.list 'ul'|'p'|'br'|'table'|'div', o.steps 'ol'|'p'|'num'|'br', o.head(level, text), o.colon, o.uni, o.up, o.noHeads
function recipeHTML(r, o) {
  const f = o.uni ? uni : x => x, H = o.head || ((n, t) => '<h' + n + '>' + esc(t) + '</h' + n + '>'), c = o.colon ? ':' : '', P = t => '<p>' + esc(f(t)) + '</p>';
  const items = l => o.list === 'ul' ? '<ul>' + l.map(x => '<li>' + esc(f(x)) + '</li>').join('') + '</ul>' : o.list === 'br' ? '<p>' + l.map(x => esc(f(x))).join('<br/>') + '</p>' : o.list === 'table' ? '<table>' + l.map(x => '<tr><td>' + esc(f(x)) + '</td></tr>').join('') + '</table>' : l.map(x => o.list === 'div' ? '<div class="ing">' + esc(f(x)) + '</div>' : P(x)).join('');
  const serv = o.servP ? o.servP(r) : r.makes || 'Serves ' + r.serves, time = 'Total time: ' + mt(r.time), meta = o.metaLine ? P('Start to Finish: ' + mt(r.time) + ' \u2022 ' + (r.makes ? r.makes.replace('Makes', 'Makes:') : 'Makes: ' + r.serves + ' servings')) : P(serv) + P(time);
  let top = H(2, o.up ? r.title.toUpperCase() : r.title) + (r.intro ? P(r.intro) : '') + (r.trap ? P(r.trap) : '') + meta;
  let ing = (o.noHeads ? '' : H(3, (o.ingWord || 'Ingredients') + c)) + r.groups.map(g => (g[0] ? H(4, g[0] + (o.colon || o.list !== 'ul' ? ':' : '')) : '') + items(g === r.groups[r.groups.length - 1] ? g[1].concat(r.asks || []) : g[1])).join('');
  let st = '', run = []; const n = { v: 0 }, flush = () => { if (!run.length) return; st += o.steps === 'ol' ? '<ol' + (n.v ? ' start="' + (n.v + 1) + '"' : '') + '>' + run.map(x => '<li>' + esc(f(x)) + '</li>').join('') + '</ol>' : o.steps === 'br' ? '<p>' + run.map(x => esc(f(x))).join('<br/>') + '</p>' : run.map((x, i) => P((o.steps === 'num' ? (n.v + i + 1) + '. ' : o.steps === 'bare' ? (n.v + i + 1) + ' ' : '') + x)).join(''); n.v += run.length; run = []; };
  r.steps.forEach(s => { if (s.h) { flush(); st += H(4, s.h + (o.colon ? ':' : '')); } else run.push(s); }); flush();
  let dir = (o.noHeads && !r.steps.some(s => s.h) ? '' : H(3, (o.stepWord || 'Directions') + c)) + st + (r.end ? P(r.end) : '') + (r.warning ? P(r.warning) : '') + (r.note ? P('Note: ' + r.note) : '') + (r.nutrition ? P(r.nutrition) : '');
  const pic = hasPic(r.no, o) && o.src ? o.src(r) : ''; if (o.pic === 'before') top = pic + top; if (o.pic === 'after' || o.pic === 'some') top = top.replace(/^([\s\S]*?<\/(?:h2|p)>)/, '$1' + pic); if (o.pic === 'end') dir += pic; if (o.pic === 'side') dir = pic + dir; if (o.pic === 'top') ing = pic + ing;
  return { top, ing, dir };
}
const bold = (n, t) => '<p class="h' + n + '"><b>' + esc(t) + '</b></p>', plain = (n, t) => '<p class="h' + n + '">' + esc(t) + '</p>';
const EPUBS = {
  'epub-lists': { name: 'Headings and lists', o: { list: 'ul', steps: 'ol', pic: 'before' }, per: 1, toc: true },
  'epub-paragraphs': { name: 'Plain paragraphs with bold headings and colons', o: { list: 'p', steps: 'p', head: (n, t) => n === 2 ? '<h2>' + esc(t) + '</h2>' : bold(n, t), colon: true, servP: r => 'Servings: ' + r.serves, pic: 'after' }, per: 1, toc: false, svgCover: true },
  'epub-plain': { name: 'Every line the same style, no heading tags', o: { list: 'p', steps: 'num', head: plain, colon: true, stepWord: 'Instructions', pic: 'end' }, per: 1, toc: true },
  'epub-linebreaks': { name: 'Lists written with line breaks', o: { list: 'br', steps: 'br', head: (n, t) => n === 2 ? '<h1>' + esc(t) + '</h1>' : bold(n, t), stepWord: 'Method', colon: true }, per: 1, toc: true },
  'epub-table': { name: 'Ingredients in a table, fractions as symbols', o: { list: 'table', steps: 'ol', uni: true, stepWord: 'Preparation', pic: 'top' }, per: 1, toc: true },
  'epub-capitals': { name: 'Names in capitals, several recipes in a chapter', o: { list: 'ul', steps: 'num', up: true, uni: true, stepWord: 'Method', pic: 'before' }, per: 3, toc: true },
  'epub-no-headings': { name: 'No Ingredients or Directions headings', o: { list: 'ul', steps: 'ol', noHeads: true, pic: 'some' }, per: 1, toc: true },
  'epub-one-line': { name: 'Time and servings on one line, no headings, step numbers with no dot', o: { list: 'p', steps: 'bare', noHeads: true, metaLine: true, head: plain }, per: 1, toc: true },
};
const PDFS = {
  'pdf-one-column': { name: 'One column', o: { list: 'ul', steps: 'ol', pic: 'after' }, css: '', two: false },
  'pdf-side-by-side': { name: 'Ingredients left, directions right', o: { list: 'p', steps: 'num', colon: false, pic: 'before' }, css: '.b{display:grid;grid-template-columns:38% 1fr;gap:26px}.b p{margin:3px 0}', two: true },
  'pdf-magazine': { name: 'Magazine: narrow columns, symbols, capitals', o: { list: 'p', steps: 'p', up: true, uni: true, stepWord: 'Method', pic: 'side' }, css: 'body{font:10.5pt/1.4 Georgia}.b{display:grid;grid-template-columns:42% 1fr;gap:24px}.b p{margin:3px 0}h2{letter-spacing:1px}', two: true },
  // two recipes in boxes on a page, each name over the left side only, the directions running from the left column into the right
  'pdf-boxes': { name: 'Two boxed recipes on a page, text running on into the next column', o: { list: 'p', steps: 'p', noHeads: true, metaLine: true, pic: 'before' }, css: '.box{position:relative;outline:1px solid #888;outline-offset:8px}.box .pic{position:absolute;right:.35in;bottom:.1in;width:1.35in;height:.9in;margin:0}body{font:8.6pt/1.3 Georgia}h2{font-size:12pt;margin:0 0 8px}.box{height:4.35in;margin-bottom:.35in}.b{columns:2;column-gap:24px;column-fill:auto;height:2.35in}.b p{margin:1px 0}h4{font-size:8.6pt;margin:3px 0 0}.edge{position:absolute;right:0;top:1in;writing-mode:vertical-rl;font-size:6pt}', boxes: true },
  'pdf-loose': { name: 'Two recipes on a page with no boxes drawn, each picture nearer the next recipe: asking is the right answer', o: { loose: true, list: 'p', steps: 'p', noHeads: true, metaLine: true, pic: 'before' }, css: '.box{position:relative}.box .pic{position:absolute;right:.35in;bottom:.1in;width:1.35in;height:.9in;margin:0}body{font:8.6pt/1.3 Georgia}h2{font-size:12pt;margin:0 0 8px}.box{height:4.35in;margin-bottom:.35in}.b{columns:2;column-gap:24px;column-fill:auto;height:2.35in}.b p{margin:1px 0}h4{font-size:8.6pt;margin:3px 0 0}.edge{position:absolute;right:0;top:1in;writing-mode:vertical-rl;font-size:6pt}', boxes: true },
  // every recipe starts on one page and ends on the next, under a running header with the page's number in it
  'pdf-over-page': { name: 'Recipes that run over onto the next page, with a running header', o: { list: 'ul', steps: 'ol', pic: 'some' }, css: 'ol:last-of-type li:last-child{break-before:page}', over: true },
};

function zip(files) { // a plain zip, stored; the epub's mimetype is first, as the format asks
  const out = [], cen = []; let at = 0;
  for (const [n, d0] of files) { const d = Buffer.from(d0), nm = Buffer.from(n), crc = zlib.crc32(d) >>> 0, h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(nm.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42);
    out.push(h, nm, d); cen.push(c, nm); at += 30 + nm.length + d.length; }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...out, cd, e]);
}
function png(w, h, rgb) { // a cover picture: one color with a lighter plate in the middle
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * (w * 3 + 1) + 1 + x * 3, on = Math.hypot(x - w / 2, y - h / 2) < w * 0.35; for (let k = 0; k < 3; k++) raw[p + k] = on ? 240 : rgb[k]; }
  return pack(w, h, raw);
}
function pack(w, h, raw) {
  const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(zlib.crc32(b) >>> 0); return Buffer.concat([l, b, c]); }, ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]);
}
// numbers in the recipes move with the seed, so a run with a new seed is a book nobody has seen: 2 -> 3 tablespoons, 45 -> 50 minutes
function vary(r, seed) {
  if (!seed) return Object.assign({ no: R.indexOf(r) }, r); let s = seed * 7919 + r.title.length * 104729; const rnd = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  const g = r.groups.map(x => [x[0], x[1].map(i => i.replace(/^(\d+)(?= (?:tablespoons|teaspoons|cups|pounds|cloves|large|slices|stalks)\b)/, (m, a) => String(+a + 1 + rnd(3))))]);
  return Object.assign({}, r, { no: R.indexOf(r), serves: r.makes ? r.serves : 2 + rnd(9), time: 15 + 5 * rnd(30), groups: g });
}
// 3.2: every recipe has a picture of its own, in a color only it has (the answer key), where real books put one. o.pic says where:
// before or after the name, at the end, beside the directions, on the page across ("facing"), or "some": only every other recipe has one
const SIZE = [600, 400], PICS = new Map();
const colorOf = i => { const h = i * 137.508 % 360, f = k => { const q = (k + h / 30) % 12; return Math.round(255 * (0.47 - 0.36 * Math.max(-1, Math.min(q - 3, 9 - q, 1)))); }; return [f(0), f(8), f(4)]; };
function foodPng(i) { // a dark table, and a plate of food in the recipe's color, darker and lighter in spots
  if (!PICS.has(i)) { const [w, h] = SIZE, c = colorOf(i), raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * (w * 3 + 1) + 1 + x * 3, on = Math.hypot(x - w / 2, y - h / 2) < h * 0.46, k = on ? 1 + 0.3 * Math.sin(x / 9) * Math.cos(y / 11) : 0.8 + 0.3 * Math.sin(y / 6); for (let j = 0; j < 3; j++) raw[p + j] = Math.max(0, Math.min(255, (on ? c : [62, 42, 30])[j] * k)); } PICS.set(i, pack(w, h, raw)); }
  return PICS.get(i);
}
const hasPic = (i, o) => !!o.pic && (o.pic !== 'some' || i % 2 === 0);
const X = (t, b) => '<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><title>' + t + '</title></head><body>' + b + '</body></html>';
function epub(id, seed) {
  const st = Object.assign({}, EPUBS[id]), rs = R.map(r => vary(r, seed)), title = 'QA Book ' + id, ch = []; st.o = Object.assign({ src: r => '<p class="pic"><img src="food' + r.no + '.png" alt=""/></p>' }, st.o);
  for (let i = 0; i < rs.length; i += st.per) ch.push({ rs: rs.slice(i, i + st.per), html: rs.slice(i, i + st.per).map(r => { const h = recipeHTML(r, st.o); return h.top + h.ing + h.dir; }).join('') });
  const cover = st.svgCover ? '<div style="text-align:center"><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%" viewBox="0 0 300 400" preserveAspectRatio="none"><image width="300" height="400" xlink:href="cover.png"/></svg></div>' : '<p><img src="cover.png" alt="cover"/></p>';
  const pages = [['Cover', cover], ['Welcome', '<h1>Welcome</h1><p>This is a made-up cookbook for testing. Nothing in it comes from a real book.</p>']].concat(ch.map(c => [c.rs[0].title, c.html]));
  const toc = st.toc ? pages.map((p, i) => [i, p[0]]) : [[0, 'Start']];
  const opf = '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">' + id + seed + '</dc:identifier><dc:title>' + title + '</dc:title><dc:creator>QA Bot</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="cov" href="cover.png" media-type="image/png" properties="cover-image"/>' + rs.filter(r => hasPic(r.no, st.o)).map(r => '<item id="f' + r.no + '" href="food' + r.no + '.png" media-type="image/png"/>').join('') + pages.map((p, i) => '<item id="c' + i + '" href="c' + i + '.xhtml" media-type="application/xhtml+xml"/>').join('') + '</manifest><spine>' + pages.map((p, i) => '<itemref idref="c' + i + '"/>').join('') + '</spine></package>';
  const files = [['mimetype', 'application/epub+zip'], ['META-INF/container.xml', '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'], ['OPS/book.opf', opf], ['OPS/nav.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>' + toc.map(t => '<li><a href="c' + t[0] + '.xhtml">' + esc(t[1]) + '</a></li>').join('') + '</ol></nav></body></html>'], ['OPS/cover.png', png(300, 400, [180, 90, 40])]].concat(rs.filter(r => hasPic(r.no, st.o)).map(r => ['OPS/food' + r.no + '.png', foodPng(r.no)])).concat(pages.map((p, i) => ['OPS/c' + i + '.xhtml', X('p', p[1])]));
  return { id, title, file: title.replace(/ /g, '-') + '.epub', type: 'epub', bytes: zip(files), style: st.name, cover: true, where: ch.map((c, i) => ({ at: i + 2, recipes: c.rs })), o: st.o };
}
const FOOT = '<div style="font-size:9px;width:100%;text-align:center">A Made-Up Kitchen Table <span class="pageNumber"></span></div>';
async function pdf(id, seed, browser) {
  const st = Object.assign({}, PDFS[id]), rs = R.map(r => vary(r, seed)), title = 'QA Book ' + id; st.o = Object.assign({ src: r => '<img class="pic" src="data:image/png;base64,' + foodPng(r.no).toString('base64') + '">' }, st.o);
  const html = '<!doctype html><meta charset="utf-8"><title>' + title + '</title><style>@page{size:letter;margin:.7in}body{font:11pt/1.45 Helvetica,Arial;margin:0}section{break-after:page}h2{font-size:20pt;margin:0 0 6px}h3{font-size:13pt;margin:10px 0 4px}h4{font-size:11pt;margin:8px 0 3px}.pic{display:block;width:2.7in;height:1.8in;margin:6px 0}ul,ol{margin:0;padding-left:20px}p{margin:5px 0}' + st.css + '</style>' + rs.map(r => { const h = recipeHTML(r, st.o); return '<section>' + h.top + '<div class="b"><div>' + h.ing + '</div><div>' + h.dir + '</div></div></section>'; }).join('');
  const page2 = () => { const out = []; for (let i = 0; i < rs.length; i += 2) out.push(rs.slice(i, i + 2)); return out; };
  if (st.boxes) { const b = r => { const h = recipeHTML(r, st.o); return '<div class="box">' + h.top + '<div class="b">' + h.ing + h.dir + '</div></div>'; }, h2 = html.slice(0, html.indexOf('<section>')) + page2().map(g => '<section style="position:relative"><div class="edge">COOKS &amp; CORNERS COOKS &amp; CORNERS COOKS &amp; CORNERS</div>' + g.map(b).join('') + '</section>').join(''); const p = await browser.newPage(); await p.setContent(h2); const bytes = await p.pdf({ preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: FOOT }); await p.close(); return { id, title, file: title.replace(/ /g, '-') + '.pdf', type: 'pdf', bytes, style: st.name, cover: false, where: page2().map((g, i) => ({ at: i, recipes: g })), o: st.o }; }
  const p = await browser.newPage(); await p.setContent(html); const bytes = await p.pdf({ preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: st.over ? FOOT : '<div style="font-size:9px;width:100%;text-align:center"><span class="pageNumber"></span></div>' }); await p.close();
  return { id, title, file: title.replace(/ /g, '-') + '.pdf', type: 'pdf', bytes, style: st.name, cover: false, where: rs.map((r, i) => ({ at: st.over ? i * 2 : i, recipes: [r] })), o: st.o };
}
module.exports = { R, EPUBS, PDFS, epub, pdf, uni, colorOf, hasPic };
