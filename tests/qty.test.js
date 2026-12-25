// Ingredient amounts (lib/qty.js, Batch 3 B3.1): reading amounts, scaling, units, and lines left as written.
// Run: node tests/qty.test.js
const Q = require('../lib/qty.js');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(a === b, m + ' -> got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const sc = (line, f) => Q.scaleLine(line, f).text;
const cv = (line, system, f) => Q.rewrite(line, { system: system, f: f == null ? 1 : f }).text;

// ---- reading ----
const P = l => Q.parse(l);
eq(P('1 1/2 cups flour').parts[0].lo, 1.5, 'mixed number');
eq(P('1-1/2 cups flour').parts[0].lo, 1.5, 'mixed number with a hyphen (old style)');
eq(P('1½ cups flour').parts[0].lo, 1.5, 'unicode fraction after a number');
eq(P('½ tsp salt').parts[0].lo, 0.5, 'unicode fraction alone');
eq(P('1.5 lb beef').parts[0].lo, 1.5, 'decimal');
eq(P('2–3 cloves garlic').parts[0].hi, 3, 'range with a dash');
eq(P('2 to 3 tbsp oil').parts[0].hi, 3, 'range with "to"');
eq(P('500g beef').parts[0].unit, 'g', 'unit against the number');
eq(P('2 Tbsp butter').parts[0].unit, 'tbsp', 'Tbsp');
eq(P('1 T olive oil').parts[0].unit, 'tbsp', 'capital T is a tablespoon');
eq(P('1 t salt').parts[0].unit, 'tsp', 'small t is a teaspoon');
eq(P('2 Tomatoes, diced').parts[0].unit, '', '"2 Tomatoes" is not tablespoons');
eq(P('2 garlic cloves').parts[0].unit, '', '"2 garlic" is not grams');
eq(P('1 large egg').parts[0].unit, '', '"1 large" is not liters');
eq(P('2 cupcakes').parts[0].unit, '', '"cupcakes" is not cups');
eq(P('1 CUP sugar').parts[0].unit, 'cup', 'upper case unit');
eq(P('2 fl oz cream').parts[0].unit, 'floz', 'fl oz');
eq(P('## For the sauce').kind, 'heading', 'heading');
eq(P('Salt and pepper to taste').kind, 'fuzzy', 'to taste');
eq(P('a pinch of cayenne').kind, 'fuzzy', 'a pinch');
eq(P('Fresh cilantro, for garnish').kind, 'fuzzy', 'for garnish');
eq(P('Toppings: cilantro, lime').kind, 'none', 'no amount');
eq(P('1 (14 oz) can black beans').kind, 'count', 'count with a size');
eq(P('1 (14 oz) can black beans').size.text, '14 oz', 'the size is kept apart');
eq(P('2 14.5 oz cans tomatoes').size.text, '14.5 oz', 'size without brackets');
eq(P('1 cup (240 ml) milk').parts.length, 2, 'the same amount in ml, read too');
eq(P('1 cup plus 2 tablespoons sugar').parts.length, 2, '"plus" a second amount');
eq(P('juice of 1 lime').kind, 'count', 'juice of 1 lime');
eq(P('Ground beef - 1 lb').parts[0].unit, 'lb', 'amount after the food');
eq(P('Chicken thighs, 2 lb').parts[0].lo, 2, 'amount after a comma');
eq(P('about 2 cups broth').approx, true, '"about" kept');
eq(P('- 2 cups flour').parts[0].lo, 2, 'bullet in front');
eq(P('1. 2 cups flour').parts[0].lo, 2, 'list number in front');
eq(P('a cup of milk').parts[0].unit, 'cup', '"a cup of"');
eq(P('an onion').kind, 'none', '"an onion" is left alone');
eq(P('half an onion').parts[0].lo, 0.5, '"half an onion"');
eq(P('a dozen eggs').parts[0].lo, 12, '"a dozen"');

// ---- scaling ----
eq(sc('1 1/2 cups flour', 2), '3 cups flour', '1 1/2 cups x2');
eq(sc('½ tsp salt', 3), '1½ tsp salt', 'unicode stays unicode');
eq(sc('1/3 cup sugar', 2), '2/3 cup sugar', 'thirds');
eq(sc('1/3 cup sugar', 3), '1 cup sugar', 'thirds to a whole');
eq(sc('3/4 cup milk', 1.5), '1 1/8 cups milk', 'plural follows the number');
eq(sc('1 cup sugar', 0.5), '1/2 cup sugar', 'singular under 1');
eq(sc('2 Tbsp butter', 1.5), '3 Tbsp butter', 'abbreviation kept as written');
eq(sc('2–3 cloves garlic, minced', 2), '4–6 cloves garlic, minced', 'range keeps its dash');
eq(sc('2 to 3 tbsp oil', 2), '4 to 6 tbsp oil', 'range keeps "to"');
eq(sc('1 (14 oz) can black beans, drained', 2), '2 (14 oz) cans black beans, drained', 'can count scales, size stays, can -> cans');
eq(sc('2 (14.5-ounce) cans tomatoes', 0.5), '1 (14.5-ounce) can tomatoes', 'cans -> can');
eq(sc('2 14.5 oz cans diced tomatoes', 0.5), '1 14.5 oz can diced tomatoes', 'size without brackets stays');
eq(sc('1 (8-oz.) package cream cheese, softened', 3), '3 (8-oz.) packages cream cheese, softened', 'packages');
eq(sc('1 cup plus 2 tablespoons sugar', 2), '2 cups plus 4 tablespoons sugar', 'both amounts');
eq(sc('1 cup (240 ml) milk', 2), '2 cups (480 ml) milk', 'both units scale');
eq(sc('juice of 1 lime', 2), 'juice of 2 limes', 'juice of');
eq(sc('1 large egg', 3), '3 large eggs', 'eggs');
eq(sc('2 Tomatoes, diced', 0.5), '1 Tomato, diced', 'tomatoes -> tomato, case kept');
eq(sc('1 large onion, diced', 2), '2 large onions, diced', 'onion after an adjective');
eq(sc('2 lemon wedges', 2), '4 lemon wedges', 'lemon in "lemon wedges" stays');
eq(sc('1 egg yolk', 2), '2 egg yolks', 'yolks');
eq(sc('1 red bell pepper', 3), '3 red bell peppers', 'bell peppers');
eq(sc('2 bay leaves', 0.5), '1 bay leaf', 'leaves -> leaf');
eq(sc('1 clove garlic', 3), '3 cloves garlic', 'clove counted');
eq(sc('1 bunch cilantro', 2), '2 bunches cilantro', 'bunches');
eq(sc('1 medium potato or 2 small', 2), '2 medium potatoes or 4 small', '"or 2 small" scales too');
eq(sc('3 eggs', 0.25), 'about 1 egg', 'eggs round to a half or a whole, with "about"');
eq(sc('3 large eggs', 0.5), '1 1/2 large eggs', 'a half egg is fine');
eq(sc('half an onion', 2), '1 onion', 'half an onion x2');
eq(sc('a cup of milk', 2), '2 cups of milk', 'a cup x2');
eq(sc('about 2 cups broth', 1.5), 'about 3 cups broth', '"about" kept once');
eq(sc('Ground beef - 1 lb', 2), 'Ground beef - 2 lb', 'amount after the food');
eq(sc('1-1/2 pounds chicken thighs', 2), '3 pounds chicken thighs', 'old-style mixed number');
eq(sc('1 tbsp sugar', 1 / 3), '1 tsp sugar', 'a third of a tablespoon -> teaspoons');
eq(sc('1/4 cup oil', 0.25), '1 tbsp oil', 'a quarter of 1/4 cup -> a tablespoon');
eq(sc('2 tbsp butter', 4), '1/2 cup butter', '8 tablespoons -> 1/2 cup');
eq(sc('1 lb ground beef', 1 / 3), '5 1/4 oz ground beef', 'a third of a pound -> ounces');
eq(sc('750 g flour', 2), '1.5 kg flour', 'grams -> kilograms');
eq(sc('500g ground beef', 1.5), '750g ground beef', 'grams stay against the number');
eq(sc('Salt and pepper to taste', 2), 'Salt and pepper to taste', 'to taste unchanged');
eq(sc('## For the sauce', 2), '## For the sauce', 'heading unchanged');
ok(Q.scaleLine('Toppings: cilantro, lime', 2).ok, 'a line with no amount is fine as it is');
const odd = Q.scaleLine('Chicken (about 3) breasts maybe', 2);
ok(!odd.ok && odd.note === 'as written' && odd.text === 'Chicken (about 3) breasts maybe', 'a number it can\'t read: left exactly as written and marked');
eq(sc('2 cups flour', 1), '2 cups flour', '1x changes nothing');
ok(!Q.scaleLine('2 cups flour', 1).changed, 'not marked changed at 1x');

// ---- units ----
eq(cv('1 cup milk', 'metric'), '240 ml milk', 'cup -> 240 ml (NIST)');
eq(cv('2 tbsp olive oil', 'metric'), '2 tbsp olive oil', 'tablespoons stay in metric (15 ml)');
eq(cv('1/4 tsp pepper', 'metric'), '1/4 tsp pepper', 'teaspoons stay in metric');
eq(cv('16 tbsp butter', 'metric'), '240 ml butter', 'tablespoons that add up to cups -> ml');
eq(cv('1 lb ground beef', 'metric'), '455 g ground beef', 'pound -> grams (rounded to 5)');
eq(cv('8 oz cream cheese', 'metric'), '225 g cream cheese', 'ounces -> grams');
eq(cv('1 qt broth', 'metric'), '960 ml broth', 'quart -> ml');
eq(cv('2 cups milk', 'metric', 3), '1.44 L milk', 'scaled and converted: liters');
eq(cv('1 cup (240 ml) milk', 'metric'), '240 ml milk', 'the bracketed ml goes when converting');
eq(cv('250 ml milk', 'us'), 'about 1 cup milk', 'ml -> about 1 cup');
eq(cv('5 ml vanilla', 'us'), '1 tsp vanilla', 'ml -> tsp');
eq(cv('1 kg potatoes', 'us'), 'about 2 1/4 lb potatoes', 'kg -> lb (2.2 lb shown as 2 1/4: bigger than it is, so "about"; 2.9.2)');
eq(cv('500 grams beef', 'us'), '17 3/4 ounces beef', 'words stay words');
eq(cv('2 L water', 'us'), '8 1/3 cups water', 'liters -> cups, plural');
eq(cv('30 g butter', 'us'), 'about 1 oz butter', '"about" when the rounding shows');
eq(cv('1 (14 oz) can beans', 'metric'), '1 (14 oz) can beans', 'can sizes stay as written');
eq(cv('2 eggs', 'metric'), '2 eggs', 'counts unchanged');
eq(cv('1 cup milk', 'us'), '1 cup milk', 'already US: unchanged');
eq(cv('500 g beef', 'metric'), '500 g beef', 'already metric: unchanged');

// ---- numbers ----
eq(Q.fmt(0.333, { unit: 'cup' }), '1/3', '0.333 -> 1/3');
eq(Q.fmt(0.375, { unit: 'cup' }), '3/8', '3/8');
eq(Q.fmt(2.5, { unit: 'cup', uni: true }), '2½', 'unicode');
eq(Q.fmt(1.25, { unit: 'tbsp' }), '1 1/2', 'tablespoons to the half');
eq(Q.fmt(453.592, { unit: 'g' }), '455', 'grams to 5 over 50');
eq(Q.fmt(12.4, { unit: 'g' }), '12', 'grams to 1 under 50');
eq(Q.fmt(2.25, { unit: 'g' }), '2.3', 'grams to 0.1 under 10');

// corrective patch, Dec 24, 2026: small spoons, "about" for a scaled amount no measure shows closely, pinches, "(250 g)"
eq(Q.fmt(1 / 16, { unit: 'tsp' }), '1/16', '1/16 tsp shown as 1/16 (it was 1/8)');
eq(Q.fmt(1 / 32, { unit: 'tsp' }), '1/32', '1/32 tsp');
eq(Q.fmt(0.01, { unit: 'tsp' }), '1/128', 'a tiny amount is never 0 (the nearest small spoon, 1/128; 2.9.2)');
eq(cv('1/16 tsp salt', 'us'), '1/16 tsp salt', '1/16 tsp in US stays');
eq(sc('1/16 tsp salt', 0.5), '1/32 tsp salt', '1/16 tsp halved');
eq(sc('1/16 tsp salt', 1.5), '3/32 tsp salt', '1/16 tsp x 1.5 is exactly 3/32 tsp, kept exact (2.9.2; it used to round up to about 1/8)');

// ---- 2.9.2 (Dec 25, 2026, ChatGPT's QA of 2.9.1): exact fractions below 1/32 tsp, nothing increased silently ----
eq(cv('1/64 tsp salt', 'us'), '1/64 tsp salt', '1/64 tsp stays 1/64 tsp in US (it became 1/32)');
eq(cv('1/128 tsp saffron', 'metric'), '1/128 tsp saffron', '1/128 tsp stays 1/128 tsp in metric');
eq(cv('3/64 tsp cayenne', 'us'), '3/64 tsp cayenne', '3/64 tsp stays exact');
eq(sc('1/64 tsp salt', 0.5), '1/128 tsp salt', '1/64 tsp halved is exactly 1/128 tsp');
eq(sc('1/32 tsp cayenne', 0.5), '1/64 tsp cayenne', '1/32 tsp halved is exactly 1/64 tsp (it became 1/32)');
eq(sc('1/32 tsp cayenne', 2), '1/16 tsp cayenne', '1/32 tsp doubled is 1/16 tsp');
eq(sc('1/16 tsp salt', 0.25), '1/64 tsp salt', '1/16 tsp at 1/4x is 1/64 tsp');
eq(sc('1/128 tsp saffron', 0.5), '1/256 tsp saffron', 'below 1/128 tsp: exact 1/256 (2.9.3; 2.9.2 said "about 1/128", twice the amount)');
eq(cv('1/3 tsp salt', 'us'), '1/3 tsp salt', '1/3 tsp at 1x in US stays 1/3 tsp (it became 3/8, an increase)');
eq(cv('1/3 tsp salt', 'metric'), '1/3 tsp salt', '1/3 tsp at 1x in metric stays 1/3 tsp');
eq(cv('5/6 cup milk', 'us'), '5/6 cup milk', '5/6 cup at 1x in US stays as written (it became 7/8)');
eq(cv('8 tbsp butter', 'us'), '8 tbsp butter', 'at 1x in US the recipe\'s own measure stays (no 8 tbsp -> 1/2 cup)');
eq(sc('1/3 tsp salt', 2), 'about 5/8 tsp salt', '2/3 tsp shown as 5/8 says about');
eq(cv('4 oz butter', 'metric'), 'about 115 g butter', '4 oz = 113.4 g shown as 115 g: about');
eq(sc('1/8 tsp nutmeg', 1.5), 'about 1/4 tsp nutmeg', '1/8 tsp x 1.5 (3/16): about 1/4');
eq(sc('1/2 tsp vanilla', 1.5), '3/4 tsp vanilla', '1/2 tsp x 1.5 = 3/4, exact: no about');
eq(sc('1 pinch salt', 2), '2 pinches salt', 'pinches');
eq(sc('2 cups (250 g) flour', 2), '4 cups (500 g) flour', 'a bracketed gram amount is scaled too');
eq(cv('2 cups (250 g) flour', 'metric'), '480 ml flour', 'and dropped when converting');
eq(sc('2 Tomatoes', 2), '4 Tomatoes', 'a capital T before a word is still not a tablespoon');
// ---- 2.9.3 (after ChatGPT's QA of 2.9.2): a tiny amount is exact, or the line is kept with a warning, never doubled ----
const RW = (l, f) => Q.rewrite(l, { f: f });
eq(sc('1/128 tsp saffron', 0.5), '1/256 tsp saffron', '1/128 tsp × ½ = exactly 1/256 tsp');
eq(sc('1/64 tsp salt', 0.25), '1/256 tsp salt', '1/64 tsp × ¼ = exactly 1/256 tsp');
eq(sc('1/256 tsp saffron', 2), '1/128 tsp saffron', '1/256 tsp × 2 = 1/128 tsp');
for (const [l, f] of [['1/256 tsp saffron', 0.5], ['1/64 tsp salt', 0.3], ['1/128 tsp saffron', 0.75], ['0.1 g saffron', 0.25]]) {
  const r = RW(l, f);
  ok(r.ok === false && r.why === 'tiny' && r.text === l, 'too small to show truly (' + l + ' × ' + f + '): kept as written, marked tiny -> ' + JSON.stringify(r));
}
ok(RW('1/128 tsp saffron', 0.5).ok !== false, 'an exact 1/256 is shown, not kept');
for (const [l, f] of [['1/128 tsp saffron', 0.5], ['1/64 tsp salt', 0.5], ['1/32 tsp cayenne', 0.5], ['1/16 tsp salt', 0.5], ['1/8 tsp salt', 0.5], ['1/3 tsp salt', 0.5], ['1/64 tsp salt', 0.3]]) {
  const r = RW(l, f), v = Q.parse(l).parts[0].lo * f;
  const shownV = r.ok === false ? null : Q.num(r.text.replace(/^about\s+/, '').split(/\s/)[0]);
  ok(r.ok === false || shownV <= v * 1.01 + 1e-12 || /^about /.test(r.text), 'never shown bigger without a warning: ' + l + ' × ' + f + ' -> ' + r.text);
}
console.log(fails ? '\n' + fails + ' of ' + n + ' FAILED' : '\nAll ' + n + ' amount tests passed');
process.exit(fails ? 1 : 0);
