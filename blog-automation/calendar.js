/*
  Topic calendar for the Nick's Lures fishing blog (nationwide, freshwater-first).

  Two posts a week:
    Tuesday  -> "seasonal": what is biting this month across the U.S., with
                regional differences (South vs. Midwest/North vs. West).
    Friday   -> rotates through four slots in order:
                technique -> beginner -> species -> gear-care
                The next slot is the one used least recently, so a skipped run
                never breaks the rotation.

  Research behind the choices (Dec 2026):
  - Black bass are the most pursued U.S. freshwater group, then panfish and
    trout (USFWS black bass & trout report:
    https://www.fws.gov/sites/default/files/documents/2024-04/1259.pdf).
  - Top reasons people enjoy fishing less: crowded spots, not catching fish,
    gear cost (ASA 2026 Special Report on Fishing:
    https://asafishing.org/press-release/2026-special-report-on-fishing/).
  - Bass spawn moves south to north: late Feb-Mar in the South, late May-June
    in the North; driven by water temperature (Field & Stream).
  - Ice season roughly late Dec - early Mar in the northern states; agencies
    cite at least 4 inches of clear ice for walking (MN DNR, Iowa DNR).
  - Fall turnover usually early October in northern lakes; fall feeding
    pushes bait into creeks (FishUSA, Virginia DWR).
*/

const SEASONAL = {
  1: [
    "Ice fishing for panfish (bluegill, crappie, perch) in the northern states",
    "Ice safety: how thick ice must be, and how to check it",
    "Winter bass in southern reservoirs: slow presentations in cold water",
    "Early pre-spawn largemouth in Florida and the Deep South",
    "Winter trout in stocked ponds and tailwaters"
  ],
  2: [
    "Late-ice walleye and perch",
    "Pre-spawn bass in the South: where they stage as water nears 50-55F",
    "Florida bass spawn: what to throw and how to fish beds ethically",
    "Getting gear ready for spring: line, hooks, and tackle box cleanup",
    "Winter crappie on brush piles and docks"
  ],
  3: [
    "Spring crappie run: when they move shallow and how to find them",
    "Pre-spawn bass moving into the Mid-South and Southwest",
    "Ice-out fishing in the North: the first open-water bite",
    "Early-spring walleye runs in rivers",
    "Reading water temperature to time the bass spawn"
  ],
  4: [
    "Bass spawn reaches the Midwest and Mid-Atlantic: bed fishing basics",
    "Trout season openers and fishing stocked streams",
    "Post-spawn bass in the South: the recovery period",
    "Spring panfish on the beds",
    "Fishing after spring rain: muddy water strategies"
  ],
  5: [
    "Northern bass spawn: late May timing and tactics",
    "Southern post-spawn bass and the shad spawn",
    "Bluegill spawning beds: the easiest bite of the year for kids",
    "Smallmouth in rivers and rocky lakes",
    "Memorial Day weekend: fishing crowded water"
  ],
  6: [
    "Summer patterns begin: bass move to offshore structure",
    "Topwater at dawn and dusk",
    "Catfish basics: baits, rigs, and the summer bite",
    "Kids and first fish: summer pond fishing",
    "Northern post-spawn bass and weedline fishing"
  ],
  7: [
    "Beat the heat: night fishing for bass and catfish",
    "Deep summer bass on ledges and humps",
    "Drop shot for finicky summer fish",
    "Fishing in hot weather: staying safe and keeping fish alive",
    "Summer walleye on structure"
  ],
  8: [
    "Late-summer schooling bass and surface feeding",
    "Dog-day panfish in deeper water",
    "River and creek smallmouth wading",
    "Catfish at night: rigs and spots",
    "Back-to-school weekend trips: easy local fishing"
  ],
  9: [
    "Early fall transition: baitfish move toward creeks",
    "Fall crankbait fishing for bass",
    "Cooling water and the walleye bite",
    "Fall trout stocking and cool-weather streams",
    "Shallow fall crappie"
  ],
  10: [
    "Fall turnover: what it is and how to fish through it",
    "Chasing bait schools in reservoir creek arms",
    "Fall walleye and pike in the North",
    "Fall bass on swimbaits and spinner rigs",
    "Short days, big fish: making the most of fall evenings"
  ],
  11: [
    "Late-fall bass near deep-water edges",
    "Cold-front fishing: adjusting when the weather drops",
    "Preparing for first ice in the North",
    "Southern fall crappie and bass",
    "Winterizing reels and storing soft plastics"
  ],
  12: [
    "First ice: safety and early-season panfish",
    "Winter jig fishing for bass",
    "Holiday gift ideas for anglers on a budget",
    "Southern winter fishing: what still bites",
    "Planning next season: keeping a fishing log"
  ]
};

const ROTATION = ["technique", "beginner", "species", "gear-care"];

const ROTATING = {
  technique: {
    label: "Techniques",
    brief: "One specific lure or rig technique, explained step by step: setup, retrieve, where and when it works, common mistakes. Prefer techniques that use soft plastic paddle tail swimbaits, curl tail grubs, darter head jigs, drop shot rigs, spinner rigs, or shallow crankbaits.",
    ideas: [
      "How to rig and fish a paddle tail swimbait on a jig head",
      "Curl tail grub: the most versatile soft plastic",
      "Darter head jigs: swimming vs. hopping",
      "Drop shot rig: setup, weights, and when to use it",
      "Spinner rigs with soft plastic bodies: retrieve speeds that work",
      "Shallow crankbaits around cover",
      "Matching swimbait color to water clarity",
      "Choosing jig head weight for depth and current",
      "Slow rolling a swimbait along the bottom",
      "Fishing a grub on a ball head for crappie and bass"
    ]
  },
  beginner: {
    label: "Beginner Help",
    brief: "Practical help for new or returning anglers. Address real barriers people report: crowded spots, not catching fish, gear cost, discomfort outdoors. Plain language, no jargon without explanation.",
    ideas: [
      "Why you are not catching fish (and what to change first)",
      "Starter tackle box under a modest budget",
      "How to find less crowded fishing spots near you",
      "Getting a fishing license: what to know in any state",
      "Five knots worth learning first",
      "How to cast a spinning reel without tangles",
      "Catch and release: handling fish so they survive",
      "Taking kids fishing: keep it short and keep them catching",
      "Reading a lake: where fish usually hold",
      "Weather, wind, and when to go"
    ]
  },
  species: {
    label: "Species Guides",
    brief: "A profile of one popular U.S. freshwater species: where it lives, what it eats, seasonal movements, best general lures and baits. Weight toward the most-pursued groups: black bass first, then panfish and trout, then catfish, walleye, pike, and white/striped bass.",
    ideas: [
      "Largemouth bass", "Smallmouth bass", "Spotted bass",
      "Crappie", "Bluegill and sunfish", "Yellow perch",
      "Rainbow trout", "Brown trout", "Channel catfish",
      "Walleye", "Northern pike", "White bass and hybrid striped bass"
    ]
  },
  "gear-care": {
    label: "Gear & Conservation",
    brief: "Gear care, line and hook choices, storage, or conservation and good on-water practices (invasive species prevention, clean-drain-dry, proper fish handling, leaving no trace).",
    ideas: [
      "Mono vs. fluorocarbon vs. braid: when each makes sense",
      "Storing soft plastics so they last",
      "Keeping hooks sharp",
      "Reel maintenance in 15 minutes",
      "Clean, drain, dry: stopping invasive species",
      "Lead, tungsten, and steel weights: what to know",
      "Organizing a tackle box by technique",
      "Picking a first rod and reel combo",
      "Fishing line recycling and keeping banks clean",
      "Polarized sunglasses: why anglers swear by them"
    ]
  }
};

/** Decide which slot a run should use. */
function pickSlot({ requested, date, existingPosts }) {
  if (requested && requested !== "auto") {
    if (requested !== "seasonal" && !ROTATING[requested]) {
      throw new Error(`Unknown slot "${requested}". Use auto, seasonal, ${ROTATION.join(", ")}.`);
    }
    return requested;
  }
  // Tuesday (UTC) runs are seasonal; every other run takes the rotation.
  if (date.getUTCDay() === 2) return "seasonal";

  // Use the rotating slot that was used least recently (never-used first).
  const lastUsed = {};
  for (const p of existingPosts) {
    if (ROTATING[p.slot] && (!lastUsed[p.slot] || p.date > lastUsed[p.slot])) lastUsed[p.slot] = p.date;
  }
  return ROTATION.slice().sort((a, b) => {
    const da = lastUsed[a] || "", db = lastUsed[b] || "";
    if (da === db) return ROTATION.indexOf(a) - ROTATION.indexOf(b);
    return da < db ? -1 : 1;
  })[0];
}

function slotLabel(slot) {
  return slot === "seasonal" ? "This Month" : ROTATING[slot].label;
}

function slotBrief(slot, date) {
  if (slot === "seasonal") {
    const month = date.getUTCMonth() + 1;
    const monthName = date.toLocaleString("en-US", { month: "long", timeZone: "UTC" });
    return {
      brief: `A seasonal post for ${monthName}: what fish are doing right now across the United States and how to catch them. Cover regional differences (for example the South vs. the Midwest/North vs. the West) instead of focusing on one state or lake. Water temperature matters more than the calendar; say so where relevant.`,
      ideas: SEASONAL[month]
    };
  }
  return { brief: ROTATING[slot].brief, ideas: ROTATING[slot].ideas };
}

module.exports = { pickSlot, slotLabel, slotBrief, ROTATION, SEASONAL, ROTATING };
