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
eq(T('Ground beef to 160°F', 'metric'), 'Ground beef to 71°C (160°F)', '160°F -> 71°C');
eq(T('Chill to 40°F or below', 'metric'), 'Chill to 4°C (40°F) or below', 'fridge 40°F -> 4°C');
eq(T('Heat to 74°C', 'us'), 'Heat to 165°F (74°C)', '74°C -> 165°F');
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
eq(C.line('1 cup water, heated to 110°F', { system: 'metric' }).text, '240 ml water, heated to 43°C (110°F)', 'amount and temperature');
eq(C.line('2 cups flour', { system: 'us', f: 1.5 }).text, '3 cups flour', 'scaling through the Units switch');
eq(C.line('Salt to taste', { system: 'metric' }).text, 'Salt to taste', 'to taste');

console.log(fails ? '\n' + fails + ' of ' + n + ' FAILED' : '\nAll ' + n + ' conversion tests passed');
process.exit(fails ? 1 : 0);
