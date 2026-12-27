// Weight mode (3.0; lib/convert.js weight()): exact weights, the recipe's own pairs, cited household weights, and every
// case that must stay as written. Run: node tests/weight.test.js
const C = require('../lib/convert.js');
let n = 0, fails = 0;
const eq = (a, b, m) => { n++; if (a !== b) { fails++; console.log('FAIL ' + m + ' -> got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); } };
const ok = (c, m) => eq(!!c, true, m);
const W = (t, o) => C.weight(t, o || {}), g = (t, f) => W(t, { f }).text, oz = (t, f) => W(t, { f, unit: 'oz' }).text;
const kept = (t, why, m) => { const r = W(t); eq(r.text, t, (m || t) + ': text unchanged'); eq(r.why, why, (m || t) + ': why'); eq(r.basis, '', (m || t) + ': no basis'); };

// ---- exact: weight to weight ----
eq(g('2 lb pork shoulder'), '907 g pork shoulder', 'mockup: 2 lb -> 907 g');
eq(W('2 lb pork shoulder').orig, '2 lb', 'original amount kept'); eq(W('2 lb pork shoulder').basis, 'exact', 'exact');
eq(oz('2 lb pork shoulder'), '32 oz (2 lb) pork shoulder', 'ounces, with the pounds');
eq(g('1.5 kg pork'), '1500 g pork', 'kg'); eq(g('500 g flour'), '500 g flour', 'already grams: untouched');
eq(g('500g harina'), '500g harina', 'already grams: spacing untouched'); eq(oz('500 g pasta'), '17.6 oz (1 lb 1.6 oz) pasta', 'g -> oz');
eq(g('8 oz cream cheese, softened'), '227 g cream cheese, softened', 'cream cheese is weighed'); eq(g('2-3 lb chicken'), '907–1361 g chicken', 'range');
eq(g('1 lb + 4 oz beef'), '567 g beef', 'pounds plus ounces'); eq(g('Ground beef - 1 lb'), 'Ground beef - 454 g', 'amount after the food');
eq(g('about 2 lb beef'), 'about 907 g beef', 'one "about", not two'); eq(g('1 lb / 450 g beef'), '450 g beef', 'the recipe\'s own grams');
eq(oz('1 lb / 450 g beef'), '16 oz (1 lb) beef', 'and its own pound');
eq(g('1 lb shrimp (31-40 count)'), '454 g shrimp (31-40 count)', 'shrimp size left alone');

// ---- the recipe's own weight wins over a table ----
for (const t of ['1 cup flour (120 g)', '1 cup (120 g) flour', '1 cup/120 g flour']) { eq(g(t), '120 g flour', t); eq(W(t).basis, 'source', t + ': source'); eq(W(t).about, false, t + ': not about'); }
eq(g('1 cup flour (120 g)', 2), '240 g flour', 'pair at 2x'); eq(g('1 cup flour (120 g)', 0.5), '60 g flour', 'pair at half');
eq(g('1 cup (4 oz) shredded cheese'), '113 g shredded cheese', 'cup with a weight in ounces');

// ---- cited household weights: always "about" ----
eq(g('1 cup all-purpose flour'), 'about 125 g all-purpose flour', 'flour'); eq(g('1 cup sugar'), 'about 200 g sugar', 'sugar: a cup is not one weight');
ok(W('1 cup flour').about && /USDA/.test(W('1 cup flour').src), 'says about, names its source');
eq(g('1 cup plus 2 tablespoons flour'), 'about 141 g flour', 'cup plus spoons'); eq(g('2 tbsp manteca (lard)'), 'about 26 g manteca (lard)', 'lard, in Spanish');
eq(g('1 cup flour', 2), 'about 250 g flour', '2x'); eq(g('1 cup flour', 0.5), 'about 63 g flour', 'half');
eq(g('1/3 cup sugar', 3), 'about 200 g sugar', 'scaled from the exact amount, not a rounded one');
eq(g('1 to 2 cups flour'), 'about 125–250 g flour', 'range'); eq(g('1/2 cup half-and-half'), 'about 121 g half-and-half', 'half-and-half is one food');
eq(g('8 fl oz milk'), 'about 244 g milk', 'fluid ounces are a volume');

// ---- fluid or weight ounces ----
kept('8 oz milk', 'fluid'); kept('12 oz beer', 'fluid'); kept('1 cup (8 oz) broth', 'fluid');
eq(g('1 cup (8 oz) milk'), 'about 244 g milk', '8 oz of milk taken as fluid: the table is used'); eq(g('1 cup (8 oz) butter'), '227 g butter', 'butter: both agree');

// ---- form and preparation ----
eq(g('1 cup packed brown sugar'), 'about 220 g packed brown sugar', 'packed'); eq(g('1 cup brown sugar, packed'), 'about 220 g brown sugar, packed', 'packed, after the comma');
kept('1 cup brown sugar', 'measure', 'brown sugar without "packed"'); kept('1 cup lightly packed brown sugar', 'measure'); kept('1 cup sifted flour', 'measure'); kept('1 cup flour, sifted', 'measure');
kept('1 heaping cup flour', 'measure'); kept('1 cup cooked rice', 'measure'); kept('1/2 cup baking soda', 'measure', 'a teaspoon weight not stretched to cups');

// ---- not known: as written, never guessed ----
for (const t of ['1 cup Mexican Coke', '1 tsp kosher salt', '1 cup chopped onion', '1 cup whole onions', '1 cup butter beans', '1 cup peanut butter', '1 cup coconut milk', '1 cup butter or margarine', '1 cup water chestnuts', '1 cup rice', '1 cup almond flour']) kept(t, 'food');
kept('3 cloves garlic, minced', 'count'); kept('2 eggs', 'count'); kept('1 (14 oz) can tomatoes', 'count'); kept('2 chicken breasts (about 1 1/2 lb)', 'count');
kept('1/2 cup flour plus 2 tbsp cornstarch', 'multi'); kept('1/2 cup sugar, divided (1/4 cup for the sauce)', 'multi'); kept('1/128 tsp salt', 'tiny');
kept('Salt to taste', ''); kept('## For the sauce', ''); kept('Fresh cilantro', '');
// kept lines still follow the servings, in the recipe's own units; one that can't be scaled says so
eq(g('1 cup Mexican Coke', 2), '2 cups Mexican Coke', 'kept, at 2x'); ok(W('1/2 cup flour plus 2 tbsp cornstarch', { f: 2 }).unscaled, 'a mixed line is not scaled');
// small amounts keep their precision
eq(g('1/4 tsp salt'), 'about 1.5 g salt', '1/4 tsp'); eq(g('1/4 tsp salt', 0.5), 'about 0.75 g salt', '1/8 tsp'); eq(oz('1/4 tsp salt'), 'about 0.05 oz salt', 'in ounces');

// ---- steps ----
const S = (t, ing, o) => C.step(t, ing, Object.assign({ system: 'weight' }, o));
eq(S('Whisk 2 cups flour and bake at 350°F for 20 minutes in a 9 inch pan.', ['2 cups flour']).plain, 'Whisk about 250 g flour and bake at 350°F for 20 minutes in a 9 inch pan.', 'amount changes; heat, time and pan do not');
eq(S('Add 1 cup Coke.', ['1 cup Coke']).plain, 'Add 1 cup Coke.', 'no weight: as written'); eq(S('Add 1 cup Coke.', ['1 cup Coke'], { f: 2 }).plain, 'Add 2 cups Coke.', '...but scaled');
eq(S('Add 1 cup water.', ['2 cups flour'], { f: 2 }).marks, 1, 'an amount tied to nothing is marked');

// ---- 3.0 preview 3 (ChatGPT's review): ounces that may be fluid, and ways of preparing that change the weight ----
for (const t of ['8 oz honey', '8 oz yogurt', '6 oz mayonnaise', '8 oz ketchup', '8 oz soup', '2 oz gin', '8 oz whiskey', '8 oz whisky', '3 oz vanilla extract', '8 oz egg whites', '8 oz melted butter', '8 oz melted chocolate', '8 oz lemonade', '8 oz marinara', '8 oz pumpkin puree', '4 oz mustard', '12 oz espresso', '8 oz salad dressing']) kept(t, 'fluid');
for (const [t, w] of [['4 oz tomato paste', '113 g tomato paste'], ['8 oz cream cheese', '227 g cream cheese'], ['8 oz mustard greens', '227 g mustard greens'], ['2 oz dry mustard', '57 g dry mustard'], ['8 oz pasta', '227 g pasta'], ['1 lb honey', '454 g honey'], ['8 oz butter, melted', '227 g butter, melted'], ['4 oz sour cream', '113 g sour cream']]) eq(g(t), w, 'still a weight: ' + t);
eq(W('8 fl oz honey').basis, 'density', '"fl oz" is a volume, so the cited weight is used'); eq(g('8 fl oz honey'), 'about 339 g honey', '8 fl oz of honey is a cup, 339 g');
for (const t of ['1 cup butter, browned', '1 cup sugar, caramelized', '1 cup sour cream, light', '1 cup heavy cream, reduced', '1 cup frozen butter', '1 cup clarified butter', '1 cup fat free sour cream', '1 cup butter, grated']) kept(t, 'measure');
for (const t of ['1 cup light brown sugar, packed', '1 cup butter, cubed', '1 cup sugar, divided', '1 cup milk, warmed']) eq(W(t).basis, 'density', 'still weighed: ' + t);

// ---- the table ----
ok(C.WEIGHTS.every(w => (w.g > 0 || w.tsp > 0) && (w.item || w.src)), 'every weight has a value and a row in the source'); ok(/^HG72/.test(C.WEIGHTS_VERSION), 'versioned');
const names = [].concat(...C.WEIGHTS.map(w => w.names)); ok(new Set(names).size === new Set(names.map(x => x.trim())).size, 'names clean');
ok(!C.WEIGHTS.some((w, i) => C.WEIGHTS.some((v, j) => j > i && w.names.some(x => v.names.includes(x)))), 'no name in two rows');
// US and Metric are untouched by Weight mode
eq(C.line('1 cup lard', { system: 'metric', scale: true }).text, '240 ml lard', 'Metric still uses only its own approved staples');
console.log(fails ? fails + ' of ' + n + ' failed' : 'weight: all ' + n + ' passed'); process.exit(fails ? 1 : 0);
