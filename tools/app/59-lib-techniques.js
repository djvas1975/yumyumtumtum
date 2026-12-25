/* ---- techniques: cooking technique and troubleshooting cards ---- */
// Technique and troubleshooting cards for the recipe page and cooking mode (Batch 3; AC-2.6 and AC-2.7 of
// Implementation Plan v0.2). Curated by hand in plain words, never written by AI, each with its sources and the
// day they were last checked. Not used by the app yet; this file is the content being prepared alongside the build.
//
// A card:
//   id        short name
//   kind      'technique' (how to do something) or 'trouble' (something went wrong: what to do)
//   title     what the card is called
//   match     words looked for in the recipe's steps and cookware (not its title); 'gear' = cookware ids from
//             lib/kitchen.js. A card shows on at most 2 steps (AC-2.6)
//   steps     what to do, in order
//   cues      how to tell it's right
//   mistakes  common ways it goes wrong
//   safety    lines that come from a food-safety source; shown as written, never changed by the app
//   sources   [{org, title, url}] the pages the card is based on (primary or official first)
//   reviewed  the day the sources were last checked, 'YYYY-MM-DD'
//   status    'draft' until the sources are confirmed against the live official page, then 'checked'
//   note      what is still to confirm (drafts only)
(function (root) {
  'use strict';
  const CARDS = [
    {
      id: 'thaw-safely', kind: 'technique', title: 'Thawing meat and poultry safely',
      match: { words: ['thaw', 'thawed', 'thawing', 'defrost', 'defrosted', 'defrosting'] }, // not 'frozen' alone: "add the frozen peas" isn't thawing
      steps: [
        'Use one of the three safe ways: in the refrigerator, in cold water, or in the microwave.',
        'Refrigerator: plan ahead, about a day for every 5 pounds; a big turkey takes several days.',
        'Cold water: keep the meat in a leak-proof bag and cover it with cold tap water. A 1-pound package can take an hour or less, 3 to 4 pounds 2 to 3 hours, a whole turkey about 30 minutes a pound.',
        'Microwave: use the defrost setting and cook the food right after it thaws.',
      ],
      cues: ['No ice crystals left in the middle before cooking.'],
      mistakes: ['Thawing on the counter, outdoors or in hot water.', 'Leaving cold-water or microwave-thawed meat to cook later.'],
      safety: [
        'After thawing in the refrigerator, ground meat, stew meat, poultry and seafood keep 1 to 2 more days; roasts, chops and steaks 3 to 5 days.',
        'Food thawed in the refrigerator can be refrozen without cooking (some quality may be lost). Food thawed in cold water or the microwave should be cooked first.',
      ],
      sources: [
        { org: 'USDA FSIS', title: 'The Big Thaw: Safe Defrosting Methods', url: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/big-thaw-safe-defrosting-methods' },
        { org: 'USDA FSIS', title: 'Turkey Basics: Safe Thawing', url: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/poultry/turkey-basics-safe-thawing' },
        { org: 'Montana State University Extension', title: 'Safe Thawing Practices', url: 'https://www.montana.edu/extension/buyeatlivebetter/other_nep_resources/fact_sheets/safethawingpractices/index.html' },
      ],
      reviewed: '2026-12-23', status: 'draft',
      note: 'Read from FSIS archive copies and extension pages that quote FSIS; the live FSIS page could not be opened on Dec 23, 2026. Confirm every number against it before marking checked.',
    },
    {
      id: 'slow-cooker-safety', kind: 'technique', title: 'Slow cooker food safety',
      match: { words: ['slow cooker', 'crock pot', 'crockpot'], gear: ['slow'] },
      steps: [
        'Thaw meat and poultry in the refrigerator before it goes in; don\'t start with frozen meat.',
        'Keep the lid on while it cooks.',
        'To keep cooked food warm for serving, heat it until steaming on the stove or in the microwave first, then put it in a preheated slow cooker.',
      ],
      cues: ['Food kept warm in the cooker stays at 140°F or above (check with a food thermometer).'],
      mistakes: ['Reheating leftovers in the slow cooker.', 'Starting with frozen meat.'],
      safety: [
        'Bacteria grow fastest between 40°F and 140°F (the "danger zone"); a slow cooker has to get food through it quickly.',
        'Reheat leftovers on the stove or in the microwave, not in the slow cooker.',
      ],
      sources: [
        { org: 'USDA FSIS', title: 'Slow Cookers and Food Safety', url: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/slow-cookers-and-food-safety' },
        { org: 'Michigan State University Extension', title: 'Cooking Safely with a Slow Cooker (E3255)', url: 'https://www.canr.msu.edu/resources/cooking_safely_with_a_slow_cooker_e3255' },
        { org: 'Clemson Cooperative Extension (HGIC)', title: 'Slow Cooker Food Safety', url: 'https://hgic.clemson.edu/factsheet/slow-cooker-food-safety/' },
        { org: 'Texas A&M AgriLife Extension', title: 'Slow Cooker Safety', url: 'https://dinnertonight.tamu.edu/?p=2160' },
      ],
      reviewed: '2026-12-23', status: 'draft',
      note: 'Fill level (lib/kitchen.js says 1/2 to 2/3 full) and the vegetables-on-the-bottom tip are already in the app from Clemson HGIC / USDA; confirm both against the live FSIS page, then add them here.',
    },
    {
      id: 'pressure-cooker-burn', kind: 'trouble', title: 'Instant Pot says "Burn" (or "OvHt", "Food Burn")',
      match: { words: ['instant pot', 'pressure cook', 'pressure cooker', 'manual high', 'high pressure'], gear: ['pressure'] },
      steps: [
        'Press Cancel. Let the pressure come down, then open the lid carefully, tilting it away from you.',
        'Look at the bottom of the inner pot. Scrape up anything stuck (browned bits from sautéing are a common cause).',
        'Add thin liquid (water or broth) if the recipe looks dry, and make sure thick sauces like tomato sauce sit on top instead of on the bottom.',
        'Check that the steam release is set to Sealing, then start the program again.',
      ],
      cues: ['The pot comes up to pressure and the float valve pops up without the message coming back.'],
      mistakes: ['Too little thin liquid.', 'Thick sauce or starch on the bottom of the pot.', 'Bits stuck to the pot after sautéing.', 'Steam release left on Venting.'],
      safety: ['Never force the lid open while the float valve is still up.'],
      sources: [
        { org: 'America\'s Test Kitchen', title: 'Your Instant Pot Says "BURN." What Should You Do?', url: 'https://www.americastestkitchen.com/articles/3395-your-instant-pot-says-burn-what-should-you-do' },
        { org: 'Instant Brands', title: 'Instant Pot user manual (model\'s own; safety section)', url: 'https://instanthome.com' },
      ],
      reviewed: '2026-12-23', status: 'draft',
      note: 'The burn steps come from a specialist publication; Instant Brands\' own support page for the message wasn\'t found on Dec 23, 2026. Confirm against the Instant Pot manual for Dave\'s model (minimum liquid, the lid rule) before marking checked.',
    },
  ];

  // the next cards to write (Batch 3 content plan): [id, kind, title, the source to start from]
  const PLAN = [
    ['food-thermometer', 'technique', 'Using a food thermometer', 'USDA FSIS Food Thermometers; FoodSafety.gov safe temperature chart'],
    ['leftovers-2-hours', 'technique', 'Cooling and storing leftovers', 'USDA FSIS Leftovers and Food Safety'],
    ['deep-fry-safety', 'technique', 'Frying in a pot of oil safely', 'USDA FSIS Deep Fat Frying and Food Safety'],
    ['air-fryer', 'technique', 'Air fryer basics and safety', 'USDA FSIS Air Fryers and Food Safety'],
    ['grease-fire', 'trouble', 'A pan of oil catches fire', 'U.S. Fire Administration / NFPA cooking fire safety'],
    ['sear-meat', 'technique', 'Browning meat for flavor', 'extension service or specialist publication'],
    ['make-roux', 'technique', 'Making a roux', 'extension service or specialist publication'],
    ['gravy-lumpy', 'trouble', 'Lumpy gravy or sauce', 'extension service or specialist publication'],
    ['sauce-too-thin', 'trouble', 'Sauce or stew too thin', 'specialist publication'],
    ['too-salty', 'trouble', 'Too salty', 'specialist publication'],
    ['rice-mushy', 'trouble', 'Rice mushy or crunchy', 'USA Rice Federation / extension service'],
    ['pressure-natural-release', 'technique', 'Natural vs quick pressure release', 'Instant Pot manual'],
    ['pressure-minimum-liquid', 'technique', 'How much liquid a pressure cooker needs', 'Instant Pot manual'],
    ['dumplings-gummy', 'trouble', 'Dumplings gummy or raw in the middle', 'specialist publication'],
    ['tortillas-crack', 'trouble', 'Tortillas crack when rolling', 'specialist publication'],
    ['temper-eggs', 'technique', 'Tempering eggs into something hot', 'specialist publication'],
    ['knead-dough', 'technique', 'Kneading and proofing dough', 'King Arthur Baking'],
    ['bread-dense', 'trouble', 'Bread dense or didn\'t rise', 'King Arthur Baking'],
    ['cookies-spread', 'trouble', 'Cookies spread flat', 'King Arthur Baking / extension service'],
    ['measure-flour', 'technique', 'Measuring flour by spoon and level', 'King Arthur Baking / extension service'],
    ['high-altitude', 'technique', 'Baking at high altitude', 'Colorado State University Extension'],
    ['marinate-safely', 'technique', 'Marinating safely', 'USDA FSIS'],
    ['cross-contamination', 'technique', 'Raw meat and cutting boards', 'USDA FSIS Cutting Boards and Food Safety'],
    ['brine-turkey', 'technique', 'Brining a turkey', 'USDA FSIS / extension service'],
    ['meat-tough', 'trouble', 'Meat came out tough', 'specialist publication'],
    ['fried-greasy', 'trouble', 'Fried food greasy or soggy', 'specialist publication'],
    ['caramelize-onions', 'technique', 'Caramelizing onions', 'specialist publication'],
  ];

  // Which cards go with which step (B3.7): words in a step (whole words, never the recipe's title), cookware a step
  // uses (gear ids from lib/kitchen.js gearFor, by step number), and words in the recipe's own cookware list (those
  // show before the steps, step 0). At most 2 cards on a step, and a card on at most 2 steps. Only cards whose
  // sources are checked are used, unless opts.drafts (tests and previews). Technique cards come before trouble ones.
  const norm = s => ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const has = (text, w) => text.indexOf(' ' + norm(w).trim() + ' ') >= 0;
  function match(recipe, gear, opts) {
    opts = opts || {};
    const cards = CARDS.filter(c => opts.drafts || c.status === 'checked').slice().sort((a, b) => (a.kind === 'trouble') - (b.kind === 'trouble'));
    const steps = ((recipe && recipe.steps) || []).map(norm), equip = norm(((recipe && recipe.equipment) || []).join(' . '));
    const byStep = {}, used = {};
    const put = (n, c) => { const k = String(n); byStep[k] = byStep[k] || []; if (byStep[k].length >= 2 || byStep[k].indexOf(c.id) >= 0 || (used[c.id] || 0) >= 2) return; byStep[k].push(c.id); used[c.id] = (used[c.id] || 0) + 1; };
    cards.forEach(c => {
      const words = (c.match && c.match.words) || [], gids = (c.match && c.match.gear) || [];
      steps.forEach((t, i) => {
        if (words.some(w => has(t, w)) || (gear || []).some(g => g && g.step === i + 1 && gids.indexOf(g.id) >= 0)) put(i + 1, c);
      });
      if (!used[c.id] && words.some(w => has(equip, w))) put(0, c);
    });
    Object.keys(byStep).forEach(k => { if (!byStep[k].length) delete byStep[k]; });
    return byStep; // {stepNumber: [card ids]}, step 0 = before the steps
  }

  const YTech = { CARDS, PLAN, match };
  if (typeof module !== 'undefined' && module.exports) module.exports = YTech;
  else root.YTech = YTech;
})(typeof window !== 'undefined' ? window : this);
/* ---- end techniques ---- */

