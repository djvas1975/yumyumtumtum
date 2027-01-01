// Cooking helpers (lib/cookmode.js) and technique card matching (lib/techniques.js match), Batch 3 B3.6 and B3.7.
// node tests/cookmode.test.js
const C = require('../lib/cookmode');
const T = require('../lib/techniques');
const K = require('../lib/kitchen');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const texts = r => C.prepList(r).map(x => x.text);

// ---- Before you start ----
const ench = { title: 'Chicken Enchiladas', ingredients: ['## Sauce', '2 tbsp olive oil', '1 small onion, diced', '2 cloves garlic, minced', '1 (15 oz) can diced tomatoes',
  '1 tsp cumin', '## Filling', '3 cups cooked chicken, shredded', '1/4 cup chopped fresh cilantro', '1 lime, juiced', '10 corn tortillas', '2 cups shredded cheese', 'salt and pepper to taste', '## To serve', 'sliced green onions, chopped'],
steps: ['Preheat the oven to 375°F. Grease a 9x13 baking dish.', 'Cook the onion in the oil until soft, then add the garlic and cumin.', 'Add the tomatoes and simmer 10 minutes.', 'Mix the chicken with half the sauce, the cilantro and the lime juice.', 'Fill the tortillas, roll, top with the rest of the sauce and the cheese, and bake 20 minutes.'] };
let t = texts(ench);
ok(t[0] === 'Heat the oven to 375°F', 'the oven comes first -> ' + t[0]);
ok(t.indexOf('Dice 1 small onion') >= 0 && t.indexOf('Mince 2 cloves garlic') >= 0 && t.indexOf('Chop 1/4 cup fresh cilantro') >= 0 && t.indexOf('Juice 1 lime') >= 0, 'dice, mince, chop and juice in the recipe\'s own words and amounts -> ' + t.join(' | '));
ok(!t.some(x => /tomato/i.test(x)), 'a can of diced tomatoes isn\'t prep');
ok(!t.some(x => /chicken|cheese|salt/i.test(x)), 'shredded (not on the list), shredded cheese and "to taste" aren\'t prep');
const green = C.prepList(ench).find(x => /green onion/i.test(x.text));
ok(green && green.optional, 'a garnish under "To serve" is still prep, marked optional');
ok(C.prepList(ench).every(x => x.from === 'step' ? typeof x.step === 'number' : typeof x.line === 'number'), 'every item says which line or step it came from (so the app can show scaled amounts)');

const bake = { title: 'Lemon Cookies', ingredients: ['1 cup butter, softened', '1 cup sugar', '1 egg, at room temperature', 'zest of 1 lemon', '2 tbsp fresh lemon juice', '1 tsp lemon zest', '2 1/2 cups flour'],
  steps: ['Heat oven to 350 degrees.', 'Measure out the flour by spooning it into the cup and leveling it.', 'Cream the butter and sugar.'] };
t = texts(bake);
ok(t[0] === 'Heat the oven to 350°F', '"Heat oven to 350 degrees" -> ' + t[0]);
ok(t.indexOf('Soften 1 cup butter (leave it out to reach room temperature)') >= 0 && t.some(x => /^Soften 1 egg/.test(x)), 'softened butter and a room-temperature egg -> ' + t.filter(x => /^Soften/.test(x)).join(' | '));
ok(t.indexOf('Zest 1 lemon') >= 0 && t.indexOf('Zest the lemon (1 tsp zest)') >= 0, '"zest of 1 lemon" and "1 tsp lemon zest" -> ' + t.filter(x => /^Zest/.test(x)).join(' | '));
ok(texts({ ingredients: ['grated zest of 1 orange', '1 lime, zested and juiced'], steps: [] }).join('|') === 'Zest 1 orange|Zest 1 lime|Juice 1 lime', '"grated zest of 1 orange" and "1 lime, zested and juiced" (both) -> ' + texts({ ingredients: ['grated zest of 1 orange', '1 lime, zested and juiced'], steps: [] }).join('|'));
ok(!t.some(x => /^Juice/.test(x)), '"2 tbsp fresh lemon juice" isn\'t juicing (the recipe doesn\'t say to)');
ok(t.some(x => /^Measure out the flour by spooning it into the cup and leveling it$/.test(x)), 'a step that says "measure out" is on the list');

const shrimp = { title: 'Garlic Shrimp', ingredients: ['1 lb shrimp, thawed if frozen', '1 lb frozen peas'], steps: ['Thaw the chicken in the refrigerator overnight.', 'Add the frozen peas and cook 3 minutes.'] };
const sp = C.prepList(shrimp);
ok(sp[0].verb === 'Thaw' && sp[0].text === 'Thaw 1 lb shrimp (if frozen)' && sp[0].card === 'thaw-safely', 'thawing first, with the safe-thawing card -> ' + sp[0].text);
ok(sp.some(x => x.text === 'Thaw the chicken' && x.from === 'step'), 'a step that says to thaw is on the list -> ' + sp.map(x => x.text).join(' | '));
ok(!sp.some(x => /peas/.test(x.text)), '"frozen peas" alone isn\'t thawing');
ok(texts({ title: 'Toast', ingredients: ['2 slices bread', '1 tbsp butter'], steps: ['Toast the bread and butter it.'] }).length === 0, 'a recipe that says none of these gets an empty list (nothing guessed)');
ok(texts({ title: 'Air Fryer Wings', ingredients: [], steps: ['Preheat the air fryer to 400°F.', 'Preheat the oven to 200°F to keep them warm.'] }).join('|') === 'Heat the air fryer to 400°F|Heat the oven to 200°F', 'the air fryer and the oven each once');

// ---- which ingredients each step uses ----
const uses = C.stepUses(ench);
const lineOf = s => ench.ingredients.indexOf(s);
ok(uses[1].indexOf(lineOf('1 small onion, diced')) >= 0 && uses[1].indexOf(lineOf('2 cloves garlic, minced')) >= 0 && uses[1].indexOf(lineOf('1 tsp cumin')) >= 0 && uses[1].indexOf(lineOf('2 tbsp olive oil')) >= 0, 'step 2 uses the onion, oil, garlic and cumin -> ' + uses[1].map(i => ench.ingredients[i]).join(' | '));
ok(uses[3].indexOf(lineOf('3 cups cooked chicken, shredded')) >= 0 && uses[3].indexOf(lineOf('1 lime, juiced')) >= 0, 'step 4 uses the chicken and the lime');
ok(uses[4].indexOf(lineOf('10 corn tortillas')) >= 0 && uses[4].indexOf(lineOf('2 cups shredded cheese')) >= 0, 'step 5 uses the tortillas and the cheese');
ok(uses[0].length === 0, 'step 1 (heat the oven, grease the dish) uses no ingredients');
const soup = { title: 'Soup', ingredients: ['## Soup', '2 cans black beans', '4 cups chicken broth', '## Spices', '1 tsp cumin', '1 tsp chili powder', '1 tsp oregano', '## Topping', '1 cup sour cream', '1 bunch scallions'],
  steps: ['Add the beans and the broth.', 'Stir in the spices.', 'Mix all the topping ingredients.', 'Add the kohlrabi.'] };
const su = C.stepUses(soup);
ok(su[0].join() === '1,2', '"the beans and the broth" find "black beans" and "chicken broth" (food families) -> ' + su[0].join());
ok(su[1].join() === '4,5,6', '"the spices" -> the spice lines -> ' + su[1].join());
ok(su[2].join() === '8,9', '"all the topping ingredients" -> the Topping group -> ' + su[2].join());
ok(su[3].length === 0, 'a food that isn\'t in the list isn\'t made up');

// ---- technique and trouble cards on steps ----
const roast = { title: 'Instant Pot Pot Roast', ingredients: ['3 lb chuck roast'], steps: ['Sear the roast in a large skillet.', 'Put the roast in the slow cooker and cook on low 8 hours.', 'Shred with two forks.'], equipment: [] };
let m = T.match(roast, K.gearFor(roast), { drafts: true });
ok(JSON.stringify(m) === JSON.stringify({ 2: ['slow-cooker-safety'] }), 'slow cooker card on step 2 only; "Instant Pot" and "Pot Roast" in the title match nothing -> ' + JSON.stringify(m));
{ // 2.9.1: the three cards are checked; a card set back to draft is never shown
  ok(JSON.stringify(T.match(roast, K.gearFor(roast))) === JSON.stringify({ 2: ['slow-cooker-safety'] }), 'a checked card shows in the app');
  const sc = T.CARDS.find(c => c.id === 'slow-cooker-safety'), st = sc.status; sc.status = 'draft';
  ok(JSON.stringify(T.match(roast, K.gearFor(roast))) === '{}', 'cards still being checked (drafts) are never shown in the app');
  sc.status = st;
}
const ip = { title: 'Chili', ingredients: [], steps: ['Thaw the beef first.', 'Brown the beef using Saute on the Instant Pot.', 'Pressure cook on high pressure 15 minutes.', 'If you see Burn, release and stir.', 'Serve.'], equipment: [] };
m = T.match(ip, K.gearFor(ip), { drafts: true });
ok(m[1] && m[1][0] === 'thaw-safely', 'thawing card on the step that says thaw');
ok(m[2] && m[2].indexOf('pressure-cooker-burn') >= 0 && !m[3] && !m[4], 'the Burn card once in the recipe, on the first step it fits (3.1) -> ' + JSON.stringify(m));
// 3.1: cutting up and quartering are prep too
{ const pr = x => texts({ title: 'x', ingredients: [x], steps: [] }).join('|');
  [['2 lb pork shoulder, cut into 2-inch chunks', 'Cut 2 lb pork shoulder into 2-inch chunks'], ['1 white onion, quartered', 'Quarter 1 white onion'], ['2 lbs potatoes, peeled and quartered', 'Quarter 2 lbs potatoes'], ['1 onion, cut in half', 'Cut 1 onion in half'],
    ['1 1/2 lbs chicken breasts cut into 1 inch cubes and patted dry', 'Cut 1 1/2 lbs chicken breasts into 1 inch cubes'], ['1 whole chicken (3 lb), cut into 8 pieces', 'Cut 1 whole chicken into 8 pieces'], ['4 carrots, chopped or cut into coins', 'Chop 4 carrots'], ['1 quartered onion', 'Quarter 1 onion'],
    ['1 can (15 oz) artichoke hearts, quartered', ''], ['2 cups cut green beans', ''], ['1 bag pre-cut fries', ''], ['3 cloves garlic, minced', 'Mince 3 cloves garlic']].forEach(t => ok(pr(t[0]) === t[1], 'prep: ' + t[0] + ' -> ' + pr(t[0])));
  const ids = C.prepList({ ingredients: ['1 onion, chopped', '2 lb beef, cut into cubes', '1 lime, juiced and quartered'], steps: [] }).map(x => x.id); ok(new Set(ids).size === ids.length, 'every prep item has its own id -> ' + ids.join()); }
ok(Object.keys(m).every(k => m[k].length <= 2), 'at most 2 cards on a step');
const gc = { title: 'Grilled Cheese', ingredients: [], steps: ['Butter the bread.', 'Cook in a skillet until golden.'], equipment: ['Large skillet'] };
ok(JSON.stringify(T.match(gc, K.gearFor(gc), { drafts: true })) === '{}', '"Grilled Cheese" gets no cards');
const eq = { title: 'Beef Stew', ingredients: [], steps: ['Cook on low 8 hours.'], equipment: ['6-quart slow cooker'] };
m = T.match(eq, [], { drafts: true });
ok(m[0] && m[0][0] === 'slow-cooker-safety', 'the recipe\'s own cookware list (no step names it) puts the card before the steps -> ' + JSON.stringify(m));
ok(JSON.stringify(T.match({ title: 'Peas', steps: ['Add the frozen peas.'] }, [], { drafts: true })) === '{}', '"frozen peas" doesn\'t bring the thawing card');

console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed\nAll cooking helper tests passed');
process.exit(fails ? 1 : 0);
