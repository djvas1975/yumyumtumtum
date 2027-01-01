/* ---- techniques: cooking technique and troubleshooting cards ---- */
// Technique and troubleshooting cards for the recipe page and cooking mode (Batch 3; AC-2.6 and AC-2.7 of
// Implementation Plan v0.2). Curated by hand in plain words, never written by AI, each with its sources and the
// day they were last checked. Copied into the app by tools/sync_caption.py; only `checked` cards show (Decision 3).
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
//   hidden    what was left out on purpose (not in the sources, or true only for some models); never shown
(function (root) {
  'use strict';
  // Corrective patch 2.9.1 (Dec 24, 2026): the three cards rewritten from the official sources ChatGPT's QA verified
  // (USDA FSIS and USDA, FoodSafety.gov, Michigan State University Extension, and Instant Brands' own Duo manual).
  // Every line below is in those sources; anything that wasn't (or that only fits some models) was taken out and is
  // listed in `hidden`, which the app never shows.
  const CARDS = [
    {
      id: 'thaw-safely', kind: 'technique', title: 'Thawing meat and poultry safely',
      match: { words: ['thaw', 'thawed', 'thawing', 'defrost', 'defrosted', 'defrosting'] }, // not 'frozen' alone: "add the frozen peas" isn't thawing
      steps: [
        'Use one of the three safe ways: in the refrigerator, in cold water, or in the microwave. It\'s also safe to cook food from frozen; it takes about 50% longer. The one exception is a slow cooker: thaw all the ingredients before they go in, and never put frozen meat or poultry in one.',
        'Refrigerator: plan ahead, and keep the refrigerator at 40°F (4°C) or below. Even a pound of ground meat needs a full day. A whole turkey needs about a day (24 hours) for every 4 to 5 pounds.',
        'Cold water: put the food in a leak-proof bag and cover it with cold tap water. Change the water every 30 minutes. About 1 pound can thaw in an hour or less, 3 to 4 pounds in 2 to 3 hours, and a whole turkey takes about 30 minutes a pound. Cook it as soon as it\'s thawed.',
        'Microwave: cook the food right after it thaws, because some parts may start to cook.',
      ],
      cues: [],
      mistakes: [
        'Thawing on the counter, in hot water, or anywhere but the refrigerator, cold water or the microwave (not in the garage, basement, car, dishwasher, a garbage bag, outdoors or on the porch).',
        'Thawing in cold water or the microwave and leaving it to cook later.',
        'Putting frozen meat or poultry in a slow cooker.',
      ],
      safety: [
        'After thawing in the refrigerator, ground meat, stew meat, poultry and seafood should be cooked within a day or two; red meat cuts like roasts, steaks and chops within 3 to 5 days.',
        'Food thawed in the refrigerator can be refrozen without cooking, though some quality may be lost. Food thawed in cold water or the microwave should be cooked before it\'s refrozen.',
      ],
      sources: [
        { org: 'USDA FSIS', title: 'The Big Thaw: Safe Defrosting Methods', url: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/big-thaw-safe-defrosting-methods' },
        { org: 'USDA FSIS', title: 'Turkey Basics: Safe Thawing', url: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/poultry/turkey-basics-safe-thawing' },
        { org: 'USDA', title: 'Cold water thawing a turkey (usda.gov blog)', url: 'https://www.usda.gov/node/17577' },
        { org: 'Michigan State University Extension', title: 'Thawing Foods Safely (E3259)', url: 'https://www.canr.msu.edu/resources/thawing_foods_safely_e3259' },
        { org: 'FoodSafety.gov', title: 'Cold Food Storage Chart: refrigerator 40°F (4°C) or below', url: 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts' },
        { org: 'USDA FSIS (Ask USDA)', title: 'What ingredients can you cook in a slow cooker? (updated Dec 17, 2024): all ingredients should be thawed', url: 'https://ask.fsis.usda.gov/article/What-ingredients-can-you-cook-in-a-slow-cooker' },
      ],
      reviewed: '2026-12-25', status: 'checked',
      hidden: ['"No ice crystals left in the middle" as a sign it\'s thawed (not in the sources)', 'Microwave times by weight (depend on the microwave)'],
    },
    {
      id: 'slow-cooker-safety', kind: 'technique', title: 'Slow cooker food safety',
      match: { words: ['slow cooker', 'crock pot', 'crockpot'], gear: ['slow'] },
      steps: [
        'Thaw every ingredient before it goes in. Never put frozen meat or poultry in a slow cooker: it can spend too long thawing, which lets bacteria multiply.',
        'Put fresh vegetables in first, at the bottom; they take longer to cook than meat and poultry.',
        'Fill the cooker at least half full and no more than two-thirds full.',
        'Keep the lid on. Take it off only to stir or to check if the food is done.',
        'Check the food with a food thermometer: 165°F for all poultry, including ground chicken and turkey; 160°F for ground beef, pork, veal and lamb; 145°F with a 3-minute rest for steaks, roasts and chops of beef, pork, veal and lamb.',
      ],
      cues: [],
      mistakes: ['Starting with frozen meat or poultry.', 'Filling it too full or too little.', 'Lifting the lid often while it cooks.', 'Reheating cold leftovers in the slow cooker.'],
      safety: [
        'Bacteria grow fastest between 40°F and 140°F (the "danger zone").',
        'Don\'t reheat cold food or leftovers in a slow cooker. Reheat them on the stove, in the microwave, or in an oven set to 325°F or higher until they reach 165°F on a food thermometer. Then they can go into a preheated slow cooker to stay hot at 140°F or above.',
        'Refrigerate leftovers within 2 hours (1 hour if it\'s above 90°F).',
      ],
      sources: [
        { org: 'Michigan State University Extension', title: 'Cooking Safely with a Slow Cooker (E3255, Oct 2022)', url: 'https://www.canr.msu.edu/resources/cooking_safely_with_a_slow_cooker_e3255' },
        { org: 'FoodSafety.gov', title: 'Warm Up with a Safely Slow-Cooked Meal', url: 'https://www.foodsafety.gov/blog/warm-safely-slow-cooked-meal' },
        { org: 'USDA', title: 'Cook Slow to Save Time: Four Important Slow Cooker Food Safety Tips', url: 'https://www.usda.gov/node/20466' },
        { org: 'USDA FSIS', title: 'Slow Cookers and Food Safety', url: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/slow-cookers-and-food-safety' },
        { org: 'USDA FSIS (Ask USDA)', title: 'What ingredients can you cook in a slow cooker? (updated Dec 17, 2024)', url: 'https://ask.fsis.usda.gov/article/What-ingredients-can-you-cook-in-a-slow-cooker' },
        { org: 'USDA FSIS (Ask USDA)', title: 'What methods of reheating food are safe? (updated Aug 14, 2024)', url: 'https://ask.fsis.usda.gov/article/What-methods-of-reheating-food-are-safe' },
        { org: 'USDA FSIS (Ask USDA)', title: 'At what temperature should I hold hot foods? (updated Dec 17, 2024)', url: 'https://ask.fsis.usda.gov/article/At-what-temperature-should-I-hold-hot-foods' },
        { org: 'FoodSafety.gov', title: 'Safe Minimum Internal Temperatures (reviewed Nov 21, 2024)', url: 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures' },
      ],
      reviewed: '2026-12-25', status: 'checked',
      hidden: ['What to do after a power outage (the sources differ)', '"Frozen vegetables are fine" (MSU Extension says so; USDA FSIS says every ingredient should be thawed, so the card follows USDA)', 'How many degrees the cooker loses each time the lid comes off'],
    },
    {
      id: 'pressure-cooker-burn', kind: 'trouble', title: 'Instant Pot says "Food Burn"',
      match: { words: ['instant pot', 'pressure cook', 'pressure cooker', 'manual high', 'high pressure'], gear: ['pressure'] },
      steps: [
        'It means the pot found a high temperature at the bottom of the inner pot and turned the heat down to keep from overheating (some models show “BRN”). Starch stuck to the bottom of the inner pot can block the heat.',
        'Turn the multicooker off and release the pressure the way the recipe says (see Food safety below).',
        'Open the lid only when the pot is fully depressurized: the float valve has dropped (some models also say on the display that it\'s OK to open). Then look at the bottom of the inner pot.',
        'Loosen anything stuck to the bottom with a wooden or silicone scraper.',
      ],
      cues: [],
      mistakes: ['Starch or browned bits left stuck to the bottom. After sautéing, take the food out, add a thin liquid (like water, broth or wine) to the hot pot and scrape the bottom with a wooden or silicone scraper.'],
      safety: [
        'Don\'t try to take the lid off while the float valve is up, and never force the lid open. A float valve that stays up, or a lid that\'s hard to open, means it\'s still under pressure.',
        'Natural release: leave the steam release on Sealing until the pressure drops by itself. Quick release: turn the steam release from Sealing to Venting; hot steam shoots out, so keep your hands, face and any bare skin away from it, don\'t lean over the pot, and never cover the steam release. How you switch it (a handle, a switch or a button) depends on the model: follow its manual.',
        'Use natural release, not quick release, for high-starch, thick or fatty foods (soups, stews, chili, pasta, oatmeal, congee) and foods that expand (beans, grains): a quick release can make them spray out.',
      ],
      sources: [
        { org: 'Instant Brands', title: 'Instant Pot Duo user manual (2021): Troubleshooting, Food burn (p. 41); Sauté, deglazing (p. 32); Important safeguards (p. 11)', url: 'https://m.media-amazon.com/images/I/A1WKFEQmtpL.pdf' },
        { org: 'Instant Brands', title: 'Instant Pot Duo user manual (2021): Natural Release and Quick Release, warnings (pp. 13-14)', url: 'https://m.media-amazon.com/images/I/A1WKFEQmtpL.pdf' },
        { org: 'Instant Brands', title: 'Instant Pot frequently asked questions (opening the lid, releasing pressure, BRN)', url: 'https://instantpot.com/pages/frequently-asked-questions' },
        { org: 'Instant Brands', title: 'Instant Pot Duo (model page named in the manual)', url: 'https://instantpot.co.uk/duo' },
      ],
      reviewed: '2026-12-25', status: 'checked',
      hidden: ['Minimum liquid amounts (they differ by model and size: 250, 375 or 500 mL on the Duo)', 'Setting the steam release to Sealing and starting again', '"Keep thick sauces like tomato sauce on top"', 'The older "Burn" and "OvHt" messages of other models (the FAQ names only BRN)', 'The FAQ\'s minimum liquid per size (1 to 2 1/2 cups; model-specific)', 'America\'s Test Kitchen (a specialist source, not the maker\'s)'],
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
    const byStep = {}, used = {}; // 3.1: each card once in a recipe, on the first step it fits
    const put = (n, c) => { const k = String(n); byStep[k] = byStep[k] || []; if (byStep[k].length >= 2 || byStep[k].indexOf(c.id) >= 0 || used[c.id]) return; byStep[k].push(c.id); used[c.id] = (used[c.id] || 0) + 1; };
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

