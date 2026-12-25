// Measurement conversions (lib/convert.js, Batch 3 B3.1): temperatures, the staples rule, and the Units switch on
// ingredient lines. Run: node tests/convert.test.js
const C = require('../lib/convert.js');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(a === b, m + ' -> got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const T = (s, sys) => C.temps(s, sys).text;

// ---- temperatures: converted first, the recipe's own in brackets ----
eq(T('Preheat the oven to 350°F.', 'metric'), 'Preheat the oven to 175°C (350°F).', 'oven 350°F -> 175°C');
eq(T('Bake at 375 °F for 20 minutes', 'metric'), 'Bake at 190°C (375 °F) for 20 minutes', 'space before °F');
eq(T('Heat oil to 350F', 'metric'), 'Heat oil to 175°C (350F)', '350F against the number');
eq(T('Set to 325-350°F', 'metric'), 'Set to 165–175°C (325-350°F)', 'range');
eq(T('Roast at 220°C for 30 min', 'us'), 'Roast at 425°F (220°C) for 30 min', '220°C -> 425°F (oven rounding to 25)');
eq(T('Bake at 180ºC', 'us'), 'Bake at 350°F (180ºC)', '180°C -> 350°F, ordinal sign');
eq(T('Bake at 200 °C', 'us'), 'Bake at 400°F (200 °C)', '200°C -> 400°F');
// safe temperatures are cooler than an oven: to the degree, never rounded to 5 or 25
eq(T('Cook until it reads 165 degrees F', 'metric'), 'Cook until it reads 74°C (165 degrees F)', 'poultry 165°F -> 74°C');
eq(T('Rest until 145°F inside', 'metric'), 'Rest until 63°C (145°F) inside', '145°F -> 63°C');
// a safe minimum is never rounded down (corrective patch, Dec 24, 2026): 160°F is 71.1°C, shown as 72°C
eq(T('Ground beef to 160°F', 'metric'), 'Ground beef to 72°C (160°F)', '160°F -> 72°C (minimum, rounded up)');
eq(T('Chill to 40°F or below', 'metric'), 'Chill to 4°C (40°F) or below', 'fridge 40°F -> 4°C');
eq(T('Heat to 74°C', 'us'), 'Heat to 166°F (74°C)', '74°C (165.2°F) -> 166°F, rounded up');
// left alone
eq(T('Add 2 C water', 'metric'), 'Add 2 C water', '"2 C" is cups, not Celsius');
eq(T('Add 2 C water', 'us'), 'Add 2 C water', '"2 C" stays in US too');
eq(T('Bake at 350 for 20 minutes', 'metric'), 'Bake at 350 for 20 minutes', 'no F or C: nothing guessed');
eq(T('Preheat the oven to 350°F.', 'us'), 'Preheat the oven to 350°F.', 'already US');
eq(T('Bake at 180°C', 'metric'), 'Bake at 180°C', 'already metric');
eq(T('Preheat the oven to 350°F.', ''), 'Preheat the oven to 350°F.', 'as written: nothing');
ok(!C.temps('Bake at 180°C', 'metric').changed && C.temps('Bake at 350°F', 'metric').changed, 'changed flag');

// ---- staples: drafts are never used ----
ok(C.STAPLES.length === 11 && C.STAPLES.every(s => s.source && s.status), 'every staple names its source and status');
ok(C.STAPLES.every(s => s.status !== 'checked' || s.gPerCup > 0), 'a checked staple has a value');
const drafts = C.STAPLES.map(s => Object.assign({}, s, { status: 'draft' }));
eq(C.line('2 cups flour', { system: 'metric', scale: true, staples: drafts }).text, '480 ml flour', 'drafts: cups of flour stay a volume');
eq(C.line('500 g harina', { system: 'us', staples: drafts }).text, '17 3/4 oz harina', 'drafts: grams of flour become ounces, not cups');
// the app's list (Decision 2): checked staples cross, always "about"; the rest don't
eq(C.line('500 g harina', { system: 'us' }).text, 'about 4 cups harina', 'checked: 500 g of flour is about 4 cups (USDA 125 g a cup)');
eq(C.line('2 cups flour', { system: 'metric', scale: true }).text, 'about 250 g flour', 'checked: with a kitchen scale, 2 cups of flour is about 250 g');
eq(C.line('2 cups flour', { system: 'metric' }).text, '480 ml flour', 'no kitchen scale: metric keeps flour a volume');
eq(C.line('100 g azúcar', { system: 'us' }).text, 'about 1/2 cup azúcar', 'checked: 100 g of sugar is about 1/2 cup');
eq(C.line('115 g mantequilla', { system: 'us' }).text, 'about 1/2 cup mantequilla', 'checked: 115 g of butter is about 1/2 cup');
eq(C.line('200 g brown sugar', { system: 'us' }).text, '7 oz brown sugar', 'still a draft: brown sugar stays a weight');
ok(C.STAPLES.filter(s => s.status === 'checked').map(s => s.id).join() === 'flour,sugar,powdered-sugar,butter,water', 'checked: flour, sugar, powdered sugar, butter, water');
// with a checked list (test values only, not the app's): about, never exact
const checked = C.STAPLES.map(s => Object.assign({}, s, { status: 'checked', gPerCup: { flour: 125, sugar: 200, butter: 227 }[s.id] || null }));
const L = (l, o) => C.line(l, Object.assign({ staples: checked }, o));
eq(L('500 g harina (flour)', { system: 'us' }).text, 'about 4 cups harina (flour)', 'grams of flour -> about 4 cups');
eq(L('2 cups flour', { system: 'metric', scale: true }).text, 'about 250 g flour', 'cups of flour -> about grams with a scale');
eq(L('2 cups flour', { system: 'metric' }).text, '480 ml flour', 'no kitchen scale: volume stays a volume');
eq(L('1 cup almond flour', { system: 'metric', scale: true }).text, '240 ml almond flour', 'almond flour is not flour');
eq(L('100 g butter', { system: 'us' }).text, 'about 7 tbsp butter', 'butter -> tablespoons');
eq(L('1 tbsp peanut butter', { system: 'metric', scale: true }).text, '1 tbsp peanut butter', 'peanut butter is not butter');
eq(L('1 cup brown sugar', { system: 'metric', scale: true }).text, '240 ml brown sugar', 'a staple with no value: nothing crosses');
ok(L('250 g sugar', { system: 'us' }).staple && /^about/.test(L('250 g sugar', { system: 'us' }).text), 'staple lines are marked and say about');

// ---- a whole line: units and temperature together ----
eq(C.line('1 cup water, heated to 110°F', { system: 'metric' }).text, '240 ml water, heated to 44°C (110°F)', 'amount and temperature (43.3°C, a cooler temperature: up)');
eq(C.line('2 cups flour', { system: 'us', f: 1.5 }).text, '3 cups flour', 'scaling through the Units switch');
eq(C.line('Salt to taste', { system: 'metric' }).text, 'Salt to taste', 'to taste');

// ---- corrective patch, Dec 24, 2026 (ChatGPT's QA of Batch 3 v1.0) ----
// food-safety temperatures: a minimum never goes down, a maximum never goes up, the recipe's own always kept
eq(T('Cook to 155°F', 'metric'), 'Cook to 69°C (155°F)', '155°F (68.3°C) -> 69°C');
eq(T('Hold hot food at 140°F or above', 'metric'), 'Hold hot food at 60°C (140°F) or above', '140°F -> 60°C exactly');
eq(T('Refrigerate at 40°F or below.', 'metric'), 'Refrigerate at 4°C (40°F) or below.', 'a maximum (40°F = 4.4°C) goes down: 4°C');
eq(T('Keep it below 41°F', 'metric'), 'Keep it below 5°C (41°F)', 'below 41°F (5°C exactly)');
eq(T('Keep it under 45°F', 'metric'), 'Keep it under 7°C (45°F)', 'under 45°F (7.2°C) -> 7°C, down');
eq(T('Cook until 63°C', 'us'), 'Cook until 146°F (63°C)', '63°C (145.4°F) -> 146°F, up');
eq(T('Bake at 350°F', 'metric'), 'Bake at 175°C (350°F)', 'oven heat still rounded the way recipes write it');
// small amounts: never rounded to a bigger spoon or to nothing
eq(C.line('1/16 tsp salt', { system: 'us' }).text, '1/16 tsp salt', '1/16 tsp salt stays 1/16 tsp (it came out as 1/8)');
eq(C.line('1/16 tsp salt', { system: 'metric' }).text, '1/16 tsp salt', '1/16 tsp in metric (teaspoons stay)');
eq(C.line('1/16 tsp salt', { f: 0.5 }).text, '1/32 tsp salt', '1/16 tsp halved: 1/32 tsp');
eq(C.line('1/16 tsp salt', { f: 2 }).text, '1/8 tsp salt', '1/16 tsp doubled: 1/8 tsp');
eq(C.line('1/4 tsp salt', { f: 0.25 }).text, '1/16 tsp salt', '1/4 tsp at a quarter: 1/16 tsp');
eq(C.line('1/3 tsp salt', { f: 0.5 }).text, 'about 1/8 tsp salt', '1/3 tsp halved (1/6): "about 1/8 tsp"');
eq(C.line('1 pinch salt', { f: 2 }).text, '2 pinches salt', 'pinch doubled: 2 pinches');
// staples only when the ingredient is surely that staple
const M = s => C.line(s, { system: 'metric', scale: true }).text, U = s => C.line(s, { system: 'us' }).text;
eq(M('1 cup butter beans'), '240 ml butter beans', 'butter beans are not butter (no grams)');
eq(U('200 g butter beans'), '7 oz butter beans', 'grams of butter beans stay a weight');
eq(M('1 cup water chestnuts, sliced'), '240 ml water chestnuts, sliced', 'water chestnuts are not water');
eq(U('225 g water chestnuts'), '8 oz water chestnuts', 'grams of water chestnuts stay a weight');
eq(M('1 cup sifted powdered sugar'), '240 ml sifted powdered sugar', 'sifted powdered sugar: no grams (sifted weighs less)');
eq(M('1 cup powdered sugar, sifted'), '240 ml powdered sugar, sifted', '"sifted" after the name: no grams either');
eq(U('100 g sifted powdered sugar'), '3 1/2 oz sifted powdered sugar', 'grams of sifted powdered sugar stay a weight');
eq(M('1 cup sifted flour'), '240 ml sifted flour', 'sifted flour: no grams');
['1 cup butter lettuce', '1 cup peanut butter', '1 cup buttermilk', '2 cups butternut squash', '1/2 cup sugar snap peas', '1 cup sugar-free syrup', '1 cup coconut water', '1 cup rose water', '2 cups self-rising flour', '1 cup rice flour', '1 cup flour tortilla strips', '1 cup melted butter', '1 cup whipped butter', '1 cup brown sugar']
  .forEach(x => ok(!/\bg\b/.test(M(x)) && !C.staple(x), 'not a staple: ' + x + ' -> ' + M(x)));
eq(M('1 cup powdered sugar'), 'about 120 g powdered sugar', 'powdered sugar (unsifted): 120 g');
eq(M('1 cup unsalted butter, softened'), 'about 225 g unsalted butter, softened', 'unsalted butter: about 227 g (shown 225)');
eq(M('1 cup butter, melted'), 'about 225 g butter, melted', 'butter measured, then melted: grams');
eq(M('2 cups (250 g) all-purpose flour, spooned and leveled'), '250 g all-purpose flour, spooned and leveled', 'all-purpose flour with its own grams: the recipe\'s 250 g, exactly (2.9.2; it used the cup density, "about 250 g")');
eq(M('1 cup warm water'), 'about 240 g warm water', 'warm water is water');
eq(M('1 cup of sugar'), 'about 200 g of sugar', '"of sugar"');
eq(U('100 g azúcar'), 'about 1/2 cup azúcar', 'azúcar');
ok(C.STAPLES.filter(s => s.status === 'checked' && /sugar|butter/.test(s.id) && s.id !== 'powdered-sugar').every(s => /ChatGPT/.test(s.via)), 'sugar and butter say they were approved from USDA publications by ChatGPT\'s QA');
// amounts in the directions: scaled when they're one of the recipe's ingredients, marked as written when it isn't sure
const ING = ['3 lb pork shoulder', '2 cups chicken broth', '1 tbsp olive oil', '2 large eggs', '1 tsp kosher salt', '1/2 cup shredded cheddar cheese', '1 (15 oz) can black beans, drained', '1/16 tsp cayenne'];
const S = (x, o) => C.step(x, ING, o).text;
eq(S('Heat 1 tbsp olive oil in a 12-inch skillet for 2 minutes.', { f: 2 }), 'Heat 2 tbsp olive oil in a 12-inch skillet for 2 minutes.', 'step: oil doubled; pan size and time stay');
eq(S('Add 2 cups of the chicken broth and simmer 20 minutes.', { f: 2 }), 'Add 4 cups of the chicken broth and simmer 20 minutes.', 'step: "of the chicken broth"');
eq(S('Beat 2 eggs with 1 tsp salt.', { f: 0.5 }), 'Beat 1 egg with 1/2 tsp salt.', 'step: counted eggs and a measure, halved');
eq(S('Add 1 (15 oz) can black beans.', { f: 2 }), 'Add 2 (15 oz) cans black beans.', 'step: a can with its size');
eq(S('Stir in 1/16 tsp cayenne.', { f: 0.5 }), 'Stir in 1/32 tsp cayenne.', 'step: small amounts too');
eq(S('Fill 12 muffin cups and bake at 350°F for 25 to 30 minutes.', { f: 2 }), 'Fill 12 muffin cups (as written) and bake at 350°F for 25 to 30 minutes.', 'step: a count that isn\'t an ingredient is marked as written; time and oven stay');
eq(S('Add 1 cup water.', { f: 2 }), 'Add 1 cup water (as written).', 'step: water that isn\'t in the ingredient list is marked, not guessed');
eq(S('Add the remaining 1/4 cup.', { f: 2 }), 'Add the remaining 1/4 cup (as written).', 'step: a measure with no food after it is marked');
eq(S('Stir in 1/2 of the sauce.', { f: 2 }), 'Stir in 1/2 of the sauce.', 'step: a share of something isn\'t an amount');
eq(S('Bake in a 9x13 pan at 350 for 20.', { f: 2 }), 'Bake in a 9x13 pan at 350 for 20.', 'step: pan size and bare numbers untouched');
eq(S('Cook until it reaches 165°F, then repeat step 3.', { f: 2 }), 'Cook until it reaches 165°F, then repeat step 3.', 'step: temperature and step number untouched');
eq(S('Cut into 1-inch pieces, 8 to 10 minutes per side.', { f: 2 }), 'Cut into 1-inch pieces, 8 to 10 minutes per side.', 'step: sizes and times untouched');
eq(S('Whisk two eggs, one at a time.', { f: 2 }), 'Whisk 4 eggs, one at a time.', 'step: a word number before an ingredient is scaled; "one at a time" isn\'t');
eq(S('Set the Instant Pot to high for 8 minutes in a 6-quart pot.', { f: 2 }), 'Set the Instant Pot to high for 8 minutes in a 6-quart pot.', 'step: cooker size and pressure time untouched');
eq(S('Heat 1 tbsp olive oil.', { f: 1 }), 'Heat 1 tbsp olive oil.', 'step: nothing at 1x and as written');
eq(S('Add 2 cups of the chicken broth.', { f: 1, system: 'metric' }), 'Add 480 ml of the chicken broth.', 'step: Units: metric converts an ingredient\'s measure');
eq(S('Add 1 cup water.', { f: 1, system: 'metric' }), 'Add 1 cup water (as written).', 'step: Units: metric marks a measure it can\'t place');
eq(S('Beat 2 eggs, then bake at 350°F.', { f: 1, system: 'metric' }), 'Beat 2 eggs, then bake at 175°C (350°F).', 'step: Units: counts unmarked, temperature converted');
const sp = C.step('Fill 12 muffin cups with 2 cups chicken broth.', ING, { f: 2 });
ok(sp.parts.some(p => p.k === 'a' && p.t === '12 muffin cups') && sp.parts.some(p => p.k === 's' && p.t === '4 cups chicken broth' && p.o === '2 cups chicken broth') && sp.plain === 'Fill 12 muffin cups with 4 cups chicken broth.' && sp.marks === 1, 'step parts: as-written and scaled pieces, plain text without marks');


// ---- 2.9.2 (Dec 25, 2026), ChatGPT's QA of 2.9.1 ----
// 1. measurements: exact tiny fractions; no staple density for mixtures or choices; the recipe's own figure kept
const MS = t => C.line(t, { system: 'metric', scale: true }).text, US = t => C.line(t, { system: 'us' }).text, X = (t, f) => C.line(t, { f: f }).text;
eq(US('1/64 tsp salt'), '1/64 tsp salt', 'below 1/32 tsp: 1/64 tsp stays exact in US');
eq(X('1/32 tsp cayenne', 0.5), '1/64 tsp cayenne', '1/32 tsp halved: 1/64 tsp, not rounded up to 1/32');
eq(MS('1/128 tsp saffron'), '1/128 tsp saffron', '1/128 tsp stays exact in metric');
eq(US('1/3 tsp salt'), '1/3 tsp salt', '1/3 tsp at 1x is never shown as 3/8 (an increase)');
eq(MS('1 cup butter or margarine'), '240 ml butter or margarine', 'butter OR margarine: no butter density, just the volume');
eq(MS('1 cup flour or almond flour'), '240 ml flour or almond flour', 'flour OR almond flour: no density');
eq(MS('1/2 cup flour plus 2 tbsp cornstarch'), '1/2 cup flour plus 2 tbsp cornstarch', 'flour PLUS cornstarch: no density, and (2.9.3) two ingredients\' amounts: kept as written');
eq(MS('1 cup sugar and butter mixed'), '240 ml sugar and butter mixed', 'a mixture: no density');
eq(MS('1 cup butter, melted, or oil'), '240 ml butter, melted, or oil', 'an alternative after a comma: no density');
eq(MS('1 cup gluten-free flour blend'), '240 ml gluten-free flour blend', 'a blend: no density');
ok(/^about 225 g butter, melted$/.test(MS('1 cup butter, melted')), 'plain butter still uses its approved density -> ' + MS('1 cup butter, melted'));
eq(MS('1 cup (125 g) flour'), '125 g flour', 'cup with its grams: metric shows the recipe\'s own 125 g, exactly');
eq(MS('1 cup flour (125 g)'), '125 g flour', 'grams in brackets after the name: metric uses them, no second figure');
eq(US('250 g flour (2 cups)'), '2 cups flour', 'US uses the recipe\'s own cups, no second figure');
eq(X('1 cup flour (125 g)', 2), '2 cups flour (250 g)', 'scaling: the bracketed grams scale too (it said "2 cups flour (125 g)")');
eq(X('250 g flour (2 cups)', 2), '500 g flour (4 cups)', 'scaling: the bracketed cups scale too');
eq(X('2 cups/250 g flour', 0.5), '1 cup/125 g flour', 'scaling a slash pair');
eq(MS('2 cups/250 g flour'), '250 g flour', 'metric picks the slash pair\'s grams');
// 2. steps: whole ingredient names only; paired amounts together; unsure stays as written
const S2 = (x, ing, o) => C.step(x, ing, o).text;
eq(S2('Stir in 2 tbsp almond butter.', ['1/2 cup butter'], { f: 2 }), 'Stir in 2 tbsp almond butter (as written).', 'step: almond butter is not the butter in the list');
eq(S2('Melt 2 tbsp butter.', ['2 tbsp almond butter'], { f: 2 }), 'Melt 2 tbsp butter (as written).', 'step: butter is not the almond butter in the list');
eq(S2('Melt 2 tbsp butter.', ['2 tbsp almond butter'], { system: 'metric', scale: true }), 'Melt 2 tbsp butter.', 'step: no butter density from an almond butter list');
eq(S2('Stir in 2 tbsp almond butter.', ['2 tbsp almond butter', '1/2 cup butter'], { f: 2 }), 'Stir in 4 tbsp almond butter.', 'step: almond butter scales when it is in the list');
eq(S2('Add 1/4 cup sugar.', ['1/2 cup brown sugar'], { f: 2 }), 'Add 1/4 cup sugar (as written).', 'step: sugar is not brown sugar');
eq(S2('Add 2 cups broth.', ['2 cups chicken broth'], { f: 2 }), 'Add 2 cups broth (as written).', 'step: a shorter name is not guessed (broth vs chicken broth)');
eq(S2('Add 1 cup flour.', ['2 cups all-purpose flour'], { f: 2 }), 'Add 2 cups flour.', 'step: "all-purpose" only describes the flour');
eq(S2('Add 1 cup flour (125 g) and mix.', ['2 cups flour'], { f: 2 }), 'Add 2 cups flour (250 g) and mix.', 'step: cups with grams after the name scale together');
eq(S2('Add 1 cup (125 g) flour and mix.', ['2 cups flour'], { f: 2 }), 'Add 2 cups (250 g) flour and mix.', 'step: cups with grams after the measure scale together');
eq(S2('Add 1 cup flour (125 g) and mix.', ['2 cups flour'], { system: 'metric' }), 'Add 125 g flour and mix.', 'step: metric uses the recipe\'s grams, one figure');
eq(S2('Add 2 cups/250 g flour.', ['2 cups flour'], { system: 'us' }), 'Add 2 cups flour.', 'step: US uses the recipe\'s cups, one figure');
eq(S2('Add 1 cup flour (125 g).', ['1 cup water'], { f: 2 }), 'Add 1 cup flour (as written) (125 g (as written)).', 'step: a pair it can\'t tie to an ingredient stays as written, both marked');
// 3. temperatures: signed; cold limits rounded down; unclear ones kept as written
eq(T('Freeze at -18°C or below.', 'us'), 'Freeze at -1°F (-18°C) or below.', '-18°C -> -1°F (it gave -65°F); a freezer limit rounds down');
eq(T('Store it at −18 °C.', 'us'), 'Store it at -1°F (−18 °C).', 'the true minus sign');
eq(T('Keep frozen at minus 18 °C.', 'us'), 'Keep frozen at -1°F (minus 18 °C).', '"minus 18"');
eq(T('Set the freezer to 0 °F.', 'metric'), 'Set the freezer to -18°C (0 °F).', '0°F -> -18°C (one digit)');
eq(T('Refrigerate at 40°F.', 'metric'), 'Refrigerate at 4°C (40°F).', 'a fridge temperature with no "below" is a limit: 4.4 -> 4°C, not 5 (it rounded up)');
eq(T('Chill to 4°C.', 'us'), 'Chill to 39°F (4°C).', 'chill to 4°C -> 39°F (39.2, rounded down)');
eq(T('Keep below 5°C.', 'us'), 'Keep below 41°F (5°C).', 'keep below 5°C -> 41°F');
eq(T('Cool to 40°F within 2 hours.', 'metric'), 'Cool to 4°C (40°F) within 2 hours.', 'cooling to 40°F is a limit');
eq(T('Reheat to 74°C.', 'us'), 'Reheat to 166°F (74°C).', 'reheating is a minimum: up');
eq(T('Hold hot at 60 °C or above.', 'us'), 'Hold hot at 140°F (60 °C) or above.', 'hot holding: 140°F');
eq(T('Sous vide at 135°F for 2 hours.', 'metric'), 'Sous vide at 135°F for 2 hours.', 'a temperature whose purpose isn\'t clear stays as written');
eq(T('Bacteria grow between 40°F and 140°F.', 'metric'), 'Bacteria grow between 40°F and 140°F.', '"between X and Y" stays as written');
eq(T('Dissolve the yeast in warm water at 110°F.', 'metric'), 'Dissolve the yeast in warm water at 43°C (110°F).', 'warm water: the nearest degree (43.3)');
eq(T('Add 2 C flour.', 'metric'), 'Add 2 C flour.', '"2 C" is cups, never a temperature');
const tp = C.step('Sous vide the steak at 135°F.', ['1 steak'], { system: 'metric' });
ok(tp.parts.some(p => p.k === 'a' && p.t === '135°F') && tp.marks === 1 && /135°F \(as written\)/.test(tp.text), 'a step\'s unclear temperature is marked "as written"');

// ---- 2.9.3 (after ChatGPT's QA of 2.9.2) ----
// a line with more than one ingredient's amount (or a share, or a weight for a count) is kept as written and marked
// whenever one factor would change it, unless every amount is this ingredient's own
const LN = (t, o) => C.line(t, o);
for (const t of ['½ cup flour plus 2 tbsp cornstarch', '1/2 cup flour plus 2 tablespoons cornstarch', '1 tsp salt and 1/2 tsp pepper',
  '1 tbsp butter or 2 tbsp oil', '2 cups water, plus 2 tbsp for later', '3 eggs plus 1 yolk', '1/2 cup sugar, divided (1/4 cup for the sauce)',
  '2 chicken breasts (about 1 1/2 lb)', '1 package (0.25 oz) active dry yeast (2 1/4 tsp)', '1 cup flour (125 g) plus 2 tbsp cornstarch', 'Juice of 2 limes (about 1/4 cup)']) {
  for (const f of [2, 0.5]) { const r = LN(t, { f: f }); ok(r.ok === false && r.why === 'multi' && r.text === t, 'more than one amount, ' + f + '×: kept and marked: ' + t + ' -> ' + r.text); }
}
for (const [t, w] of [['½ cup flour plus 2 tbsp cornstarch', 'metric'], ['2 cups water, plus 2 tbsp for later', 'metric'], ['2 chicken breasts (about 1 1/2 lb)', 'metric'], ['1/2 cup sugar, divided (1/4 cup for the sauce)', 'metric'], ['250 g flour plus 2 tbsp cornstarch', 'us']]) {
  const r = LN(t, { system: w }); ok(r.ok === false && r.why === 'multi' && r.text === t, 'more than one amount, ' + w + ': kept and marked: ' + t + ' -> ' + r.text);
}
eq(LN('1 tsp salt and 1/2 tsp pepper', { system: 'metric' }).text, '1 tsp salt and 1/2 tsp pepper', 'spoons stay in metric, so nothing changes and nothing is marked');
ok(LN('1 tsp salt and 1/2 tsp pepper', { system: 'metric' }).ok !== false, '... not marked');
// still scaled: one ingredient's own amounts, sizes, cuts, temperatures, percents, ratios and shrimp grades
for (const [t, f, want] of [['1 cup plus 2 tablespoons flour', 2, '2 cups plus 4 tablespoons flour'], ['1 (14 oz) can tomatoes', 2, '2 (14 oz) cans tomatoes'],
  ['1 package (8 oz) cream cheese', 2, '2 packages (8 oz) cream cheese'], ['2 14.5 oz cans tomatoes', 2, '4 14.5 oz cans tomatoes'], ['1 cup flour (125 g)', 2, '2 cups flour (250 g)'],
  ['1 lb chicken, cut into 1 inch pieces', 2, '2 lb chicken, cut into 1 inch pieces'], ['1 onion, cut into 8 wedges', 2, '2 onions, cut into 8 wedges'],
  ['1 lb 80/20 ground beef', 2, '2 lb 80/20 ground beef'], ['1 lb shrimp (31-40 count)', 2, '2 lb shrimp (31-40 count)'], ['1 cup warm water (110°F)', 2, '2 cups warm water (110°F)'],
  ['1 cup milk, 2% or whole', 2, '2 cups milk, 2% or whole'], ['Salt and pepper, 1 tsp each', 2, 'Salt and pepper, 2 tsp each'], ['juice of 1 lime', 2, 'juice of 2 limes'],
  ['2 eggs, one at a time', 2, '4 eggs, one at a time'], ['1 cup flour, plus more for dusting', 2, '2 cups flour, plus more for dusting'], ['Ground beef - 1 lb', 2, 'Ground beef - 2 lb']]) {
  const r = LN(t, { f: f }); ok(r.ok !== false && r.text === want, 'one ingredient\'s own amount still scales: ' + t + ' -> ' + r.text + ' (want ' + want + ')');
}
// a name followed by a word that may be more of a food's name is another food: kept as written (butter beans aren't butter)
for (const [ing, st, want] of [[['1/2 cup butter'], 'Add 2 cups butter beans and stir.', 'Add 2 cups butter beans (as written) and stir.'],
  [['1 lb chicken'], 'Add 2 cups chicken broth.', 'Add 2 cups chicken broth (as written).'], [['2 cups sugar'], 'Stir in 1 cup sugar snap peas.', 'Stir in 1 cup sugar snap peas (as written).'],
  [['1 cup milk'], 'Whisk in 1 cup milk chocolate chips.', 'Whisk in 1 cup milk chocolate chips (as written).'], [['2 cups flour'], 'Add 1 cup flour tortilla strips.', 'Add 1 cup flour tortilla strips (as written).'],
  [['2 cups flour'], 'Add 1 cup flour mixture.', 'Add 1 cup flour mixture (as written).'], [['1 cup cream'], 'Add 1 cup cream cheese.', 'Add 1 cup cream cheese (as written).'],
  [['1 cup rice'], 'Add 2 cups rice vinegar.', 'Add 2 cups rice vinegar (as written).'],
  // still tied: the whole name, then a stop, punctuation, how it's prepared, or an adverb
  [['1/2 cup butter', '1 can butter beans'], 'Add 2 cups butter beans and stir.', 'Add 4 cups butter beans and stir.'], [['1/2 cup butter'], 'Melt 2 tbsp butter in a pan.', 'Melt 4 tbsp butter in a pan.'],
  [['1/2 cup butter'], 'Add 2 tbsp butter, melted.', 'Add 4 tbsp butter, melted.'], [['1 cup milk'], 'Add 1 cup milk slowly.', 'Add 2 cups milk slowly.'],
  [['2 cups flour'], 'Stir in 1 cup flour until smooth.', 'Stir in 2 cups flour until smooth.'], [['2 cans black beans'], 'Add 1 can black beans drained.', 'Add 2 cans black beans drained.'],
  [['2 tbsp olive oil'], 'Heat 1 tbsp olive oil over medium heat.', 'Heat 2 tbsp olive oil over medium heat.']]) {
  eq(S2(st, ing, { f: 2 }), want, 'step name match (' + ing.join('; ') + ')');
}
eq(S2('Add 2 cups butter beans and stir.', ['1/2 cup butter'], { system: 'metric' }), 'Add 2 cups butter beans (as written) and stir.', 'not tied, and metric would change it: marked');
console.log(fails ? '\n' + fails + ' of ' + n + ' FAILED' : '\nAll ' + n + ' conversion tests passed');
process.exit(fails ? 1 : 0);
