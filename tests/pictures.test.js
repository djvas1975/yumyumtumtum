// The picture rules on their own (lib/pictures.js): what's a photo on a page, which recipe it belongs to, when it isn't certain,
// and which picture of the collection fits a dish. No browser. node tests/pictures.test.js
const P = require('../lib/pictures.js'), { photo } = require('./lib/photo.js');
let bad = 0, n = 0; const ok = (c, m, x) => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  got ' + JSON.stringify(x))); }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);

// ---- pictures drawn on a PDF page
{ const O = { save: 1, restore: 2, transform: 3, paintFormXObjectBegin: 4, paintFormXObjectEnd: 5, clip: 6, eoClip: 7, constructPath: 8, paintImageXObject: 9, paintInlineImageXObject: 10 }, V = [1, 0, 0, -1, 0, 792];
  const run = l => P.boxes(l.map(x => O[x[0]]), l.map(x => x.slice(1)), O, V, 612, 792).map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h), !!b.full, +b.d.toFixed(1)]);
  const img = (x, y, w, h, px) => [['save'], ['transform', w, 0, 0, h, x, 792 - y - h], ['paintImageXObject', 'i', px || w * 4, 10], ['restore']];
  eq(run(img(40, 60, 240, 180)), [[40, 60, 240, 180, false, 4]], 'a picture\'s place and how sharp it is');
  eq(run([].concat(img(40, 60, 240, 180), img(500, 20, 40, 40), img(40, 300, 500, 30))), [[40, 60, 240, 180, false, 4]], 'a logo and a banner aren\'t photos');
  eq(run([['save'], ['clip'], ['constructPath', 28, [], [100, 400, 400, 600]], ['transform', 612, 0, 0, 792, 0, 0], ['paintImageXObject', 'i', 1224, 10], ['restore']]), [[100, 192, 300, 200, false, 2]], 'a picture cut off by its frame: only what shows');
  eq(run([['paintFormXObjectBegin', [1, 0, 0, 1, 50, 100], [0, 0, 200, 150]], ['transform', 300, 0, 0, 300, 0, 0], ['paintImageXObject', 'i', 600, 10], ['paintFormXObjectEnd']]), [[50, 542, 200, 150, false, 2]], 'a picture inside a form, moved and framed');
  eq(run([].concat.apply([], [0, 1, 2, 3, 4, 5].map(i => img(60, 100 + i * 40, 300, 40)))), [[60, 100, 300, 240, false, 4]], 'one photo cut into six strips is one picture');
  eq(run([].concat(img(0, 0, 612, 470), img(0, 470, 612, 322))), [[0, 0, 612, 792, true, 4]], 'a full-page photo in two halves is one');
  eq(run([].concat(img(40, 100, 200, 160), img(240, 100, 200, 160))).length, 2, 'two photos that touch stay two');
  eq(run([].concat(img(40, 100, 200, 160, 200), img(40, 100, 200, 160, 1600))), [[40, 100, 200, 160, false, 8]], 'the same place twice is one picture, at its best sharpness');
  eq(run(img(0, 0, 612, 792)), [[0, 0, 612, 792, true, 4]], 'a picture that fills the page is marked'); }

// ---- photos to recipes on one page
const R = (t, k) => ({ title: t, ingredients: ['2 cups ' + k + ' pieces', '1 tablespoon ' + k + ' oil', '3 cloves ' + k + ' garlic'], steps: ['Heat the ' + k + ' pan slowly.', 'Stir the ' + k + ' mixture until done.'], notes: [], left: [] });
const block = (r, x, y) => [{ s: r.title, x: x, y: y, w: r.title.length * 8, h: 16 }].concat(r.ingredients.concat(r.steps).map((s, i) => ({ s: s, x: x, y: y + 22 + i * 14, w: s.length * 5, h: 10 }))); // 92 high
const pic = (x, y, w, h) => ({ x, y, w, h, a: w * h / (612 * 792), d: 4 }), go = (pics, items, rs, fr) => P.match(pics, P.lines(items), rs, 612, 792, fr).map(m => [m.pick, m.sure]);
const A = R('Almond Chicken', 'almond'), B = R('Barley Soup', 'barley'), C = R('Cherry Pie', 'cherry'), D = R('Date Cake', 'date');
eq(go([pic(40, 40, 250, 160), pic(320, 40, 250, 160), pic(40, 420, 250, 160), pic(320, 420, 250, 160)], [].concat(block(A, 40, 225), block(B, 320, 225), block(C, 40, 605), block(D, 320, 605)), [A, B, C, D]), [[0, true], [1, true], [2, true], [3, true]], 'four recipes in a grid, each under its picture');
eq(go([pic(40, 40, 200, 90), pic(40, 260, 200, 90), pic(40, 480, 200, 90)], [].concat(block(A, 40, 150), block(B, 40, 370), block(C, 40, 590)), [A, B, C]), [[0, true], [1, true], [2, true]], 'one column, each picture over its recipe');
eq(go([pic(40, 150, 200, 90), pic(40, 370, 200, 90), pic(40, 590, 200, 90)], [].concat(block(A, 40, 40), block(B, 40, 260), block(C, 40, 480)), [A, B, C]), [[0, true], [1, true], [2, true]], 'one column, each picture under its recipe');
eq(go([pic(240, 60, 200, 140), pic(240, 420, 200, 140)], [].concat(block(A, 40, 70), block(B, 40, 430)), [A, B]), [[0, true], [1, true]], 'pictures beside their recipes');
{ const r = go([pic(40, 152, 200, 90)], [].concat(block(A, 40, 40), block(B, 40, 272)), [A, B]); eq(r.map(x => x[1]), [false, false], 'one picture right between two recipes: not certain for either'); ok(r.every(x => x[0] === 0), 'it\'s still offered to both', r); }
eq(go([pic(40, 152, 200, 90)], [].concat(block(A, 40, 40), [{ s: 'Our Barley Soup on a cold day', x: 40, y: 254, w: 150, h: 8 }], block(B, 40, 282)), [A, B]), [[-1, false], [0, true]], 'a caption with the dish\'s name settles it');
{ const t = [].concat(block(A, 40, 70)); t.splice(1, 0); eq(go([pic(40, 92, 250, 150)], [{ s: A.title, x: 40, y: 80, w: 100, h: 16 }].concat(block(A, 40, 240).slice(1), block(B, 320, 70)), [A, B]), [[0, true], [-1, false]], 'a picture between a name and its list belongs to that recipe'); }
eq(go([pic(330, 200, 90, 70), pic(40, 40, 520, 260)], block(A, 40, 330), [A]), [[1, true]], 'one recipe with a big photo and a small one: the big one');
eq(go([pic(40, 40, 520, 200)], [].concat(block(A, 40, 265), block(B, 320, 265)), [A, B]).map(x => x[1]), [false, false], 'one wide picture over two recipes: not certain');
{ const story = Array.from({ length: 9 }, (_, i) => ({ s: 'A long story about a market in another town, part ' + i, x: 330, y: 270 + i * 14, w: 240, h: 10 })); eq(go([pic(330, 90, 240, 160)], block(A, 40, 90).concat(story), [A])[0][1], false, 'a picture that sits with an article, not the recipe: not certain'); }
{ const ps = [pic(440, 250, 97, 65), pic(440, 590, 97, 65)], t = [].concat(block(A, 40, 60), block(B, 40, 385), [{ s: B.ingredients[0] + ' and more', x: 300, y: 408, w: 260, h: 10 }]); B.notes = [B.ingredients[0] + ' and more'];
  eq(go(ps, t, [A, B]).map(x => x[1]), [false, false], 'small pictures nearer the next recipe than their own: not certain, never the wrong one');
  eq(go(ps, t, [A, B], [{ x: 20, y: 30, w: 570, h: 300 }, { x: 20, y: 355, w: 570, h: 310 }]), [[0, true], [1, true]], 'a box drawn around each recipe and its picture settles it');
  eq(go(ps, t, [A, B], [{ x: 20, y: 30, w: 570, h: 700 }]).map(x => x[1]), [false, false], 'one box around both says nothing'); B.notes = []; }
{ const full = Object.assign(pic(0, 0, 612, 792), { full: true }); eq(go([full], block(A, 40, 90), [A]), [[-1, false]], 'a background behind the whole page is never the picture'); }
{ const over = block(A, 50, 110).concat(block(B, 320, 110)); eq(go([pic(30, 80, 560, 160)], over, [A, B]).map(x => x[1]), [false, false], 'a picture with the recipes printed on it is a background'); }
{ const s = P.lines([{ s: '2', x: 40, y: 100, w: 6, h: 10 }, { s: 'cups', x: 49, y: 100, w: 20, h: 10 }, { s: 'rice', x: 72, y: 100, w: 18, h: 10 }, { s: 'Stir', x: 320, y: 100, w: 20, h: 10 }]).map(l => l.t); eq(s, ['2 cups rice', 'Stir'], 'words make lines, and two columns stay two lines'); }

// ---- the page across
eq([P.caption('Barley Soup with Herbs, page 41', 'Barley Soup'), P.caption('Mushroom Tarts', 'GLUTEN-FREE', 'Serves 4 Mushroom Tarts 1 cup flour'), P.caption('Minestrone with Cheese Toasts', 'Breakfast Clafoutis', 'Breakfast Clafoutis 2 eggs'), P.caption('40', 'Barley Soup'), P.caption('A bowl of soup', 'Barley Soup')], ['yes', 'yes', 'no', '', ''], 'the words on a photo\'s page name this dish, another one, or say nothing');
eq([P.facing({ num: 41, before: { photo: true }, after: {} }), P.facing({ num: 40, before: { photo: true }, after: { photo: true } })], [{ side: 'before', sure: true }, { side: 'after', sure: true }], 'an odd page has its photo on the left, an even one on the right');
eq(P.facing({ num: 0, before: { photo: true }, after: { photo: true } }).sure, false, 'photos on both sides and no page number: not certain');
eq(P.facing({ num: 0, before: { photo: true }, after: {} }).sure, false, 'a photo page on one side and no page number: offered, not certain');
eq(P.facing({ num: 0, before: { photo: true }, after: { photo: true, names: true } }), { side: 'after', sure: true }, 'the photo page that names the dish');
eq(P.facing({ num: 41, several: true, before: { photo: true } }).sure, false, 'two recipes on the page: the photo across could be either');
eq(P.facing({ num: 40, before: { photo: true }, after: {} }).sure, false, 'the photo on the back of the page isn\'t across from it: not certain');
eq([P.edgeNum(P.lines([{ s: 'Soups and Stews', x: 300, y: 770, w: 80, h: 8 }, { s: '27', x: 384, y: 770, w: 10, h: 8 }]), 792), P.edgeNum(P.lines([{ s: '28 Soups', x: 40, y: 770, w: 60, h: 8 }]), 792), P.edgeNum(P.lines([{ s: '2 cups', x: 40, y: 400, w: 60, h: 8 }, { s: 'Made in 2014 by us', x: 40, y: 770, w: 90, h: 8 }]), 792)], [27, 28, 0], 'a page number on its own, or next to the chapter\'s name');
eq([P.bleed({ x: 0, y: 0, w: 210, h: 792 }, 612, 792), P.bleed({ x: 400, y: 0, w: 212, h: 792 }, 612, 792), P.bleed({ x: 0, y: 0, w: 210, h: 400 }, 612, 792), P.bleed({ x: 0, y: 0, w: 612, h: 792 }, 612, 792)], ['before', 'after', '', ''], 'a strip down one side is the edge of the photo on the page next to it');
eq(P.facing({ num: 12 }), null, 'no photo pages: nothing'); eq([P.printed(40, [{ n: 41, d: 1 }]), P.printed(40, [{ n: 0, d: 1 }, { n: 350, d: -1 }])], [40, 0], 'a page number counts only when the pages around it count the same way');

// ---- an e-book in reading order
{ const x = (r, p) => [{ s: r.title, path: p }].concat(r.ingredients.concat(r.steps).map(s => ({ s: s, path: p }))), i = (k, p, alt) => ({ pic: k, alt: alt || '', area: 1, path: p || ['r'] }), F = (t, rs) => P.inOrder(t, rs).map(m => [m.pick, m.sure]);
  eq(F([].concat(i(0), x(A, ['r']), i(1), x(B, ['r']), i(2), x(C, ['r'])), [A, B, C]), [[0, true], [1, true], [2, true]], 'e-book: a picture before each recipe');
  eq(F([].concat(x(A, ['r']), i(0), x(B, ['r']), i(1), x(C, ['r']), i(2)), [A, B, C]), [[0, true], [1, true], [2, true]], 'e-book: a picture after each recipe');
  { const a = x(A, ['r']), b = x(B, ['r']); a.splice(1, 0, i(0)); b.splice(1, 0, i(1)); eq(F(a.concat(b), [A, B]), [[0, true], [1, true]], 'e-book: a picture under each name'); }
  eq(F([].concat(x(A, ['r']), i(0), x(B, ['r'])), [A, B]).map(m => m[1]), [false, false], 'e-book: one picture between two recipes isn\'t certain');
  eq(F([].concat(x(A, ['r', 'a']), i(0, ['r', 'b']), x(B, ['r', 'b'])), [A, B]), [[0, false], [0, true]], 'e-book: unless it\'s in the same box as one of them');
  eq(F([].concat(x(A, ['r']), i(0, ['r'], 'Barley soup in a blue bowl'), x(B, ['r'])), [A, B])[1], [0, true], 'e-book: or its description names one'); }

// ---- a picture that says it's something else is offered, never picked by itself (3.2.0.2, ChatGPT's review of 3.2.0.1)
{ const soup = { title: 'Chicken Soup', ingredients: ['1 whole chicken', '2 carrots, sliced', '1 onion'], steps: ['Simmer everything for two hours.', 'Season and serve hot.'] }, x = (r, p) => [{ s: r.title, path: p }].concat(r.ingredients.concat(r.steps).map(s => ({ s: s, path: p }))), i = (k, alt) => ({ pic: k, alt: alt || '', area: 1, path: ['r', 'f'] }), one = (t, rs) => P.inOrder(t, rs || [soup]).map(m => [m.pick, m.sure]), cap = s => ({ s: s, path: ['r', 'f', 'c'] });
  eq(one([i(0, 'Chocolate Layer Cake')].concat(x(soup, ['r']))), [[0, false]], 'e-book: one recipe (Chicken Soup) and one picture described as Chocolate Layer Cake: offered, not picked');
  eq(one(x(soup, ['r']).concat(i(0, 'Chocolate Layer Cake'))), [[0, false]], 'the same with the picture after the recipe'); eq(one([i(0, ' Chocolate Layer Cake'), cap('Chocolate Layer Cake')].concat(x(soup, ['r']))), [[0, false]], 'the same words again under the picture don\'t count as "on the recipe\'s page"');
  eq(one([i(0, ''), cap('Chocolate Layer Cake')].concat(x(soup, ['r']))), [[0, false]], 'a caption that is only a line under the picture counts too'); eq(one([i(0, 'Chicken Pot Pie')].concat(x(soup, ['r']))), [[0, false]], 'sharing a word isn\'t enough: Chicken Pot Pie isn\'t Chicken Soup');
  eq(['', 'Chicken Soup', 'A bowl of chicken soup', 'Soup', 'image', 'Cover image', 'IMG 2041.jpg', 'Photograph by Ann Lee, page 12'].map(a => one([i(0, a)].concat(x(soup, ['r'])))[0]), Array(8).fill([0, true]), 'no description, its own name, or one that says nothing: picked as before');
  eq(one([i(0, 'Mushroom Tarts')].concat(x({ title: 'GLUTEN-FREE', ingredients: ['1 cup rice flour'], steps: ['Mix.', 'Mushroom Tarts keep for two days.'] }, ['r'])), [{ title: 'GLUTEN-FREE', ingredients: ['1 cup rice flour'], steps: ['Mix.', 'Mushroom Tarts keep for two days.'] }]), [[0, true]], 'a name Convert got wrong doesn\'t count against a picture the recipe\'s own words name');
  eq(one([].concat(i(0, 'Chocolate Layer Cake'), x(soup, ['r']), i(1), x(B, ['r'])), [soup, B]), [[0, false], [1, true]], 'two recipes: only the one whose picture says something else is asked about');
  const L = (s, x, y, w) => ({ s: s, x: x, y: y, w: w || s.length * 5, h: 10 }), pg = [L('Chicken Soup', 300, 80)].concat(soup.ingredients.concat(soup.steps).map((s, k) => L(s, 300, 110 + k * 14))), on = c => go([pic(40, 72, 220, 170)], pg.concat(c ? [].concat(c).map((s, k) => L(s, 40, 256 + k * 12)) : []), [soup]);
  eq([on('Chocolate Layer Cake'), on('Chocolate Layer Cake, page 212'), on(['Chocolate Layer', 'Cake with cherries']), on('Chicken Pot Pie')], Array(4).fill([[0, false]]), 'PDF: a caption under the picture that names another dish: offered, not picked'); eq([on(''), on('Chicken Soup'), on('Serves 4'), on('Photograph by Ann Lee')], Array(4).fill([[0, true]]), 'PDF: no caption, its own name, or words that name no dish: picked as before');
  eq([P.caption('Chocolate Layer Cake', 'Chicken Soup'), P.caption('Chicken Pot Pie', 'Chicken Soup'), P.caption('Chicken Pot Pie', 'Chicken Soup', 'Chicken Pot Pie filling'), P.caption('Chicken', 'Chicken Soup')], ['no', 'no', 'yes', ''], 'the rule itself'); }

{ const h = s => P.habit(s.split('').map(c => c === '-' ? '' : c)); eq([h('-PRPRPR-PRPR-PR'), h('-RPRPRP-RP-RPRP-'), h('-PRPR-RPRP-PR'), h('RPRPRPRPR'), h('-PRPR-')], ['before', 'after', '', '', ''], 'where a book puts its photo pages: settled only when three or more say the same and none says otherwise'); }

// ---- photos on a scanned page
{ const W = 420, H = 544, paper = [244, 238, 226], page = () => { const p = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const k = ((i * 7919) % 13) - 6; p[i * 4] = paper[0] + k; p[i * 4 + 1] = paper[1] + k; p[i * 4 + 2] = paper[2] + k; p[i * 4 + 3] = 255; } return p; };
  const print = (p, x, y, w, n) => { for (let l = 0; l < n; l++) for (let j = 0; j < 6; j++) for (let i = 0; i < w; i++) if ((i * 31 + j * 17 + l * 7) % 5 < 2 && i % 23 > 3) { const k = ((y + l * 11 + j) * W + x + i) * 4; p[k] = 60; p[k + 1] = 56; p[k + 2] = 50; } }, put = (p, q, x, y) => { for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) { const k = ((y + j) * W + x + i) * 4, m = (j * q.w + i) * 3; p[k] = q.data[m]; p[k + 1] = q.data[m + 1]; p[k + 2] = q.data[m + 2]; } };
  const see = (p, t) => P.areas(p, W, H, t).map(b => [b.x, b.y, b.w, b.h]), close = (a, b) => a.length === b.length && b.every(z => a.some(q => q.every((v, i) => Math.abs(v - z[i]) <= 5)));
  let p = page(); print(p, 30, 30, 360, 40); eq(see(p), [], 'a scanned page of print has no photos');
  p = page(); put(p, photo('red', 180, 130), 30, 40); put(p, photo('green', 170, 120), 220, 300); print(p, 30, 190, 360, 8); print(p, 30, 440, 170, 8); ok(close(see(p), [[30, 40, 180, 130], [220, 300, 170, 120]]), 'two photos on a scanned page, to within a few dots', see(p));
  p = page(); for (let y = 60; y < 220; y++) for (let x = 40; x < 380; x++) { const k = (y * W + x) * 4; p[k] = 250; p[k + 1] = 214; p[k + 2] = 150; } print(p, 50, 70, 320, 12); eq(see(p), [], 'a tinted box with words isn\'t a photo');
  p = page(); put(p, photo('teal', W, H), 0, 0); eq([see(p).length, P.fullPhoto(p, W, H)], [0, true], 'a photo that fills the page'); p = page(); print(p, 30, 30, 360, 40); eq(P.fullPhoto(p, W, H), false, 'a page of print isn\'t one'); }

// ---- the collection
{ const T = { tacos: ['Tacos with Salsa', 'Salmon Tacos', 'Birria Tacos', 'Tacos de Carne Asada'], soup: ['Chicken Tortilla Soup', 'Caldo de Res'], casserole: ['Taco Casserole', 'Chicken Pot Pie', 'Green Bean Casserole'], 'pasta-salad': ['Deviled Egg Macaroni Salad'], pork: ['Instant Pot Carnitas', 'Pork Chops in Gravy', 'Adobo Pork'], sauce: ['Lisa\'s Favorite Carne Asada Marinade', 'Taco Sauce'],
    rice: ['Chicken Fried Rice', 'Arroz con Pollo'], frozen: ['Arroz con Leche'], chicken: ['Sweet Tea Brined Chicken', 'BBQ Chicken', 'Chicken and Rice'], beef: ['Steak and Eggs', 'Hamburger Steak and Gravy'], fish: ['Crab Cakes', 'Teriyaki Salmon'], pozole: ['Easy Pozole Rojo'], chili: ['Turkey Chili', 'Chile con Carne'], 'mac-cheese': ['Mac & Cheese'], pie: ['Pumpkin Pie', 'Peach Cobbler'], cake: ['Coffee Cake'], '': ['Grandma\'s Secret', 'Overnight Oats'] };
  for (const k in T) eq(T[k].map(P.dish), T[k].map(() => k), (k || 'nothing') + ': ' + T[k].join(', '));
  eq([P.food({ title: 'Grandma\'s Secret', cats: ['soups'] }), P.food({ title: 'Sunday Special', cats: ['main'], foods: ['onion', 'ground beef'] }), P.food({ title: 'Sunday Special', cats: [], foods: ['onion'] })], ['soup', 'beef', ''], 'no dish in the name: the category, then the main food, then nothing');
  eq([P.near('pozole', ['soup', 'dinner']), P.near('wings', ['chicken']), P.near('tacos', ['tacos']), P.near('drink', ['dinner']), P.near('soup', []), P.near('', ['dinner'])], ['soup', 'chicken', 'tacos', '', '', ''], 'the closest picture that\'s there, and nothing rather than a wrong one');
  const keys = P.FOOD.map(f => f.k); eq([keys.length, new Set(keys).size, keys.every(k => /^[a-z-]+$/.test(k))], [48, 48, true], '48 pictures, each name once'); const first = ['tacos', 'enchiladas', 'soup', 'chili', 'pasta-red', 'pasta-creamy', 'casserole', 'chicken', 'beef', 'pork', 'fish', 'burger', 'salad', 'cake', 'cookies', 'dinner'];
  eq(keys.filter(k => !P.near(k, first)), ['pizza', 'eggs', 'pancakes', 'bread', 'sauce', 'dip', 'bites', 'drink', 'hot-drink', 'muffins'], 'set 1 alone: nothing for these rather than a wrong picture'); ok(P.HAVE.every(k => keys.includes(k)), 'the pictures listed as there are all in the collection'); }
console.log(bad ? '\n' + bad + ' of ' + n + ' failed' : '\nall ' + n + ' passed'); process.exit(bad ? 1 : 0);
