// 3.1: "Mexican", "nacho", "Oaxaca", "Chihuahua" and the blends are cheese only when the line says cheese or can't be
// anything else. Through 3.0.0.10 "1 cup Mexican Coke" went on the shopping list as "Mexican", under Dairy.
//     node tests/cheese.test.js [folder of another build, to see it fail there]
const path = require('path'), P = require(path.join(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), 'lib/pantry.js'));
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const is = l => P.readIngredient(l, false).ids.indexOf('cheese') >= 0;
// [line, what it should be read as ('' = no food it knows, kept by its own name)]
const NOT = [['1 cup Mexican Coke', ''], ['12 oz Mexican beer', 'beer'], ['1 lb Mexican chorizo', 'sausage'], ['2 cups Mexican rice', 'rice'], ['1 Mexican lime, juiced', 'lime'], ['1/2 cup Mexican crema', 'sour cream'], ['1 tsp Mexican oregano', 'oregano'],
  ['1 (14 oz) can Mexican-style stewed tomatoes', 'canned tomatoes'], ['1 can Mexican corn', 'corn'], ['1 tablet Mexican chocolate, chopped', 'chocolate'], ['2 tbsp Mexican seasoning', ''], ['Nacho chips, for serving', ''], ['1/4 cup nacho rings', ''], ['2 tbsp pickled nacho jalapeños', 'chiles'],
  ['2 Chihuahua chiles', 'chiles'], ['1 tbsp Oaxaca mole paste', ''], ['3 tbsp Oaxacan black mole paste', ''], ['1 bag Italian blend vegetables', ''], ['1 tbsp Italian blend seasoning', ''], ['1 tbsp taco blend', ''], ['2 tsp fiesta blend seasoning', ''], ['1 bag fiesta blend vegetables', ''],
  ['1 lb shredded Mexican chicken', 'chicken'], ['2 cups shredded Mexican beef', 'beefy'], ['Mexican', ''], ['1 cup Mexican-style corn', 'corn'], ['1 cup Mexican vanilla ice cream', 'ice cream'], ['8 oz taco blend spices', ''], ['1 lb Italian sausage', 'sausage'], ['4 Mexican-style hot dogs', 'sausage']];
const YES = ['2 cups shredded Mexican blend', '2 cups shredded Mexican cheese', '1 cup Mexican blend cheese', '1 cup shredded Mexican-style cheese blend', '2 cups Mexican blend', '1 (8 oz) bag Mexican blend, divided', '2 cups Mexican four cheese blend', '2 cups shredded Mexican Four Cheese', '1 cup nacho cheese', '1 can nacho cheese sauce',
  '8 oz Oaxaca cheese, shredded', '8 oz Oaxaca', '1 cup Oaxaca, grated', '1 cup shredded Oaxaca', '6 oz Chihuahua cheese', '1 cup shredded Chihuahua or Monterey Jack', '1 cup grated chihuahua', 'Oaxaca', '1 cup Italian blend cheese', '1 cup shredded Italian blend', '1 1/2 cups shredded fiesta blend, for topping',
  '1 cup taco blend cheese', '1 cup shredded taco blend', '1 cup asadero', '4 oz Velveeta', '1 cup cheddar', '1 cup shredded sharp cheddar cheese', '2 slices American cheese', '1 cup queso', '8 oz Monterey Jack, shredded'];
NOT.forEach(([l, want]) => { const r = P.readIngredient(l, false); ok(!is(l), l + ' is not cheese -> ' + r.ids.join()); ok(want ? r.ids.indexOf(want) >= 0 : !r.ids.length && !!r.core, l + ' is read as ' + (want || 'its own name') + ' -> ' + (r.ids.join() || r.core)); });
YES.forEach(l => ok(is(l), l + ' is still cheese'));
ok(NOT.length + YES.length >= 40, 'at least 40 lines');
// on the list: its own name, and not in the Dairy section
const core = P.readIngredient('1 cup Mexican Coke', false).core; ok(core === 'mexican coke' && P.aisleOf(null, 'Mexican Coke') !== 'Dairy', 'Mexican Coke keeps its name, and isn\'t under Dairy -> ' + P.aisleOf(null, 'Mexican Coke'));
// "Foods you don't eat" and the kitchen use the same reader
const kit = P.makePantry([P.lookupFood('shredded Mexican blend')].filter(Boolean), []);
ok(P.pantryHas(kit, 'cheese'), 'a bag of Mexican blend in the kitchen is cheese'); ok(P.lookupFood('Mexican Coke').id.indexOf('x:') === 0, 'Mexican Coke in the kitchen is itself -> ' + P.lookupFood('Mexican Coke').id);
console.log(fails ? '\n' + fails + ' of ' + n + ' failed' : '\n' + n + ' passed, 0 failed'); process.exit(fails ? 1 : 0);
