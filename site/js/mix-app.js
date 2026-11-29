/* PeroXcity field mix app.
   Batch method: 32 oz Part B per gallon of Part A. Water is the only thing that changes.
   1:4 / 1:3 / 1:2 match the local order desk. 1:1 is spot-only and is not on the label. */

const LEVELS = [
  {
    ratio: "1:4", name: "Light / everyday", water: 4, boz: 32 / 5, verified: true,
    job: "House wash, wood, pavers, concrete, siding, pool decks, roofs.",
    desc: "One gallon of Part A makes 5 gallons. Start here when you are not sure.",
    apps: [
      ["House wash and vinyl siding", "12V soft-wash, low pressure"],
      ["Wood, decks, and fences", "Keep it wet, then rinse"],
      ["Travertine and light tile", "Test a hidden spot first"],
      ["Light concrete and pavers", "Stamped concrete, pool decks, patios"],
      ["Driveways and average jobs", "Even coverage, do not let it dry"],
      ["Awnings and outdoor furniture", "Low pressure, rinse thoroughly"],
      ["Roofs", "Low pressure. Not galvanized or bare aluminum"],
      ["Light grout", "Apply, dwell, rinse"]
    ]
  },
  {
    ratio: "1:3", name: "Heavy organic", water: 3, boz: 32 / 4, verified: true,
    job: "Mold, algae, pet odor, boats, RVs, deeper grease.",
    desc: "Step up when 1:4 leaves a shadow or the growth is thick.",
    apps: [
      ["Heavy mold and algae", "Saturate, dwell, rinse"],
      ["Pet odor", "Treat the source, then extract or rinse"],
      ["Grout with urine staining", "Saturate the lines, 15 to 30 minutes"],
      ["Grease and barbecue residue", "Agitate while it is wet"],
      ["Deep tile, pavers, stamped concrete", "Brush in, rinse"],
      ["RVs, boats, pool decks", "Soft-wash or a pump-up sprayer"],
      ["Brick, block, soot, and smoke", "Even coverage, then rinse or HEPA"]
    ]
  },
  {
    ratio: "1:2", name: "Super strength", water: 2, boz: 32 / 3, verified: true,
    job: "Hoods, dumpsters, restaurant floors, heavy grease, bio cleanup.",
    desc: "The strongest ratio on the label.",
    apps: [
      ["Hoods and dumpsters", "Full PPE. Contain the runoff"],
      ["Heavy grease", "Apply, agitate, rinse"],
      ["Restaurant floors and dumpster pads", "Contain and collect runoff"],
      ["Bio cleanup", "Follow local disposal rules"],
      ["Loading areas and filthy equipment", "Contain runoff"],
      ["Restoration and pre-encapsulation", "Respirator in any enclosed space"]
    ]
  },
  {
    ratio: "1:1", name: "Spot only", water: 1, boz: 32 / 2, verified: false,
    job: "A small stubborn spot after a 1:2 pass. Never a whole surface.",
    desc: "Not on the label. Part A is 35% peroxide. At 1:1 the mix is much hotter than the other ratios.",
    apps: [
      ["A stain that survived 1:2", "Spot only, agitate, rinse fast"],
      ["Set-in grease on a pad", "Small area, contain runoff"],
      ["Bio stain on concrete", "Spot treat and follow disposal rules"],
      ["Do not use on wood, stone, or vinyl", "Stay at 1:4 or 1:3 there"]
    ]
  }
];

const SURFACES = [
  { name: "Vinyl / siding", cov: 200, level: 0 },
  { name: "Wood deck / fence", cov: 200, level: 0 },
  { name: "Concrete / pavers", cov: 200, level: 1 },
  { name: "Roof, asphalt", cov: 175, level: 0 },
  { name: "Crawl space framing", cov: 100, level: 1 },
  { name: "Grease / hood", cov: 80, level: 2 }
];
const BASE_RATES = [0.2, 0.3, 0.2, 0.45, 0.6, 1.5];
const BASE_RANGES = ["$0.15–0.25", "$0.25–0.40", "$0.15–0.30", "$0.35–0.60", "$0.45–0.90", "$1.00–2.50"];
const AREA_KINDS = [
  { name: "Pavers / patio", vertical: false },
  { name: "Driveway / concrete", vertical: false },
  { name: "Pool deck", vertical: false },
  { name: "Deck floor", vertical: false },
  { name: "Walkway", vertical: false },
  { name: "Siding wall", vertical: true },
  { name: "Fence", vertical: true },
  { name: "Retaining wall", vertical: true }
];
const SCREENS = new Set(["home", "chart", "tools", "jobs", "coverage", "measure", "roof", "price", "rinse", "ask", "safety", "more"]);

const $ = (id) => document.getElementById(id);
const stage = $("stage");

const state = {
  screen: "home",
  level: 0,
  finishedGal: 5,
  sqft: 1200,
  surface: 2,
  covLevel: 1,
  areas: [{ kind: 0, w: 20, l: 30, qty: 1 }],
  pitch: 6,
  footprint: 1800,
  pitchLive: false,
  rinseMin: 20,
  rinseEnd: 0,
  rinseLeft: 0,
  rinseDone: false,
  stirEnd: 0,
  stirLeft: 0,
  lines: [],
  msgs: [{ role: "assistant", text: "Ask about a ratio, Part B, a surface, or PPE. I answer from the label and this chart. Anything past that, call 1-888-253-6962." }],
  draft: "",
  pj: { base: null, adder: 0.25, kitPrice: 99, hours: 3, rate: 45, crew: 1, fuel: 25, other: 0, commPct: 0 },
  savedJobs: 0
};

function el(tag, attrs, kids) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([key, value]) => {
    if (value == null || value === false) return;
    if (key === "class") node.className = value;
    else if (key === "ariaPressed") node.setAttribute("aria-pressed", value ? "true" : "false");
    else node.setAttribute(key, String(value));
  });
  append(node, kids);
  return node;
}
function append(node, kids) {
  if (kids == null || kids === false) return;
  if (Array.isArray(kids)) {
    kids.forEach((kid) => append(node, kid));
    return;
  }
  node.append(kids.nodeType ? kids : document.createTextNode(String(kids)));
}

function fmtGal(value) {
  const rounded = Math.round((Number(value) + 1e-9) * 100) / 100;
  const text = Math.abs(rounded - Math.round(rounded)) < 0.001
    ? String(Math.round(rounded))
    : rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return text + (Math.abs(rounded - 1) < 0.001 ? " gallon" : " gallons");
}
function fmtOz(v) {
  if (v >= 128) {
    const g = Math.round(v / 128 * 10) / 10;
    return (Number.isInteger(g) ? String(g) : g.toFixed(1)) + " gal";
  }
  return Math.max(1, Math.round(v)) + " oz";
}
function partBAmount(v) {
  return Math.max(1, Math.round(v)) + " oz";
}
function partBLabel(v) {
  const oz = Math.max(1, Math.round(v));
  if (oz < 32) return "Part B";
  const bottles = Math.round(oz / 32 * 10) / 10;
  const text = Number.isInteger(bottles) ? String(bottles) : bottles.toFixed(1);
  return "Part B · " + text + (bottles === 1 ? " bottle" : " bottles");
}
function mmss(seconds) {
  const s = Math.max(0, seconds);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function money(value) {
  return "$" + Math.round(value).toLocaleString("en-US");
}

function dose(level, finishedGal) {
  const oz = finishedGal * 128;
  const parts = 1 + level.water;
  const unit = oz / parts;
  const partAGal = unit / 128;
  const partB = finishedGal * level.boz;
  const kits = Math.max(1, Math.ceil(partAGal - 1e-9));
  return {
    partAOz: unit,
    waterOz: unit * level.water,
    partB,
    partAGal,
    kits,
    leftover: kits - partAGal,
    finishedGal
  };
}
function coverageMath() {
  const surface = SURFACES[state.surface];
  const level = LEVELS[state.covLevel];
  const finishedGal = state.sqft / surface.cov;
  const plan = dose(level, finishedGal);
  return { surface, level, finishedGal, plan };
}
function roofMath() {
  const factor = Math.sqrt(1 + (state.pitch / 12) ** 2);
  const sqft = Math.round(state.footprint * factor);
  const deg = Math.round(Math.atan(state.pitch / 12) * 180 / Math.PI);
  let name = "Very steep. Do not walk it.";
  if (state.pitch <= 3) name = "Low slope. Walkable.";
  else if (state.pitch <= 6) name = "Conventional. Walkable with care.";
  else if (state.pitch <= 9) name = "Steep. Use a harness.";
  return { factor, sqft, deg, name, squares: Math.round(sqft / 100 * 10) / 10 };
}
function areaRows() {
  return state.areas.map((area) => {
    const kind = AREA_KINDS[area.kind];
    return { ...area, kind, sq: Math.round(area.w * area.l * area.qty) };
  });
}

function loadApp() {
  try {
    const saved = JSON.parse(localStorage.getItem("px-app") || "null");
    if (saved && typeof saved === "object") {
      ["level", "finishedGal", "sqft", "surface", "covLevel", "pitch", "footprint"].forEach((key) => {
        if (Number.isFinite(Number(saved[key]))) state[key] = Number(saved[key]);
      });
      if (Array.isArray(saved.areas) && saved.areas.length) state.areas = saved.areas;
      if (saved.pj && typeof saved.pj === "object") state.pj = { ...state.pj, ...saved.pj };
    }
  } catch (error) { /* keep defaults */ }
  state.level = Math.min(LEVELS.length - 1, Math.max(0, state.level));
  state.surface = Math.min(SURFACES.length - 1, Math.max(0, state.surface));
  state.covLevel = Math.min(LEVELS.length - 1, Math.max(0, state.covLevel));
  state.finishedGal = Math.min(500, Math.max(0.5, state.finishedGal));
  try {
    state.savedJobs = JSON.parse(localStorage.getItem("px-profit-jobs") || "[]").length;
  } catch (error) { state.savedJobs = 0; }
  const end = Number(localStorage.getItem("px-rinse-end") || 0);
  if (end > Date.now()) {
    state.rinseEnd = end;
    state.rinseLeft = Math.ceil((end - Date.now()) / 1000);
    state.rinseMin = Math.max(1, Math.round(state.rinseLeft / 60));
  } else if (end) localStorage.removeItem("px-rinse-end");
}
function saveApp() {
  const { level, finishedGal, sqft, surface, covLevel, areas, pitch, footprint, pj } = state;
  localStorage.setItem("px-app", JSON.stringify({ level, finishedGal, sqft, surface, covLevel, areas, pitch, footprint, pj }));
}
function readLines() {
  try {
    const saved = JSON.parse(localStorage.getItem("px-lines") || "[]");
    return Array.isArray(saved) ? saved.filter((line) => line && line.sku && line.qty > 0) : [];
  } catch (error) {
    return [];
  }
}

function tabFor(screen) {
  if (screen === "chart") return "chart";
  if (screen === "ask") return "ask";
  if (screen === "safety" || screen === "more") return "more";
  if (screen === "home") return "home";
  return "tools";
}
function go(screen, replace) {
  if (!SCREENS.has(screen)) screen = "home";
  state.screen = screen;
  const url = location.pathname + location.search + "#" + screen;
  if (replace) history.replaceState({ screen }, "", url);
  else if ((location.hash || "#").slice(1) !== screen) history.pushState({ screen }, "", url);
  window.scrollTo(0, 0);
  render();
}
function toast(text) {
  const node = $("toast");
  node.hidden = false;
  node.textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.hidden = true; }, 3400);
}
async function post(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The desk could not do that.");
  return data;
}
function paintPill(cart) {
  const pill = $("cart-pill");
  if (!pill) return;
  if (cart && typeof cart.subtotal === "number") {
    const count = (cart.lines || []).reduce((sum, line) => sum + line.qty, 0);
    pill.textContent = cart.subtotal ? "$" + Number(cart.subtotal).toLocaleString("en-US") : count ? "Quote" : "$0";
    return;
  }
  const lines = state.lines;
  let kits = 0;
  let priced = 0;
  let quote = false;
  lines.forEach((line) => {
    if (line.sku === "kit") kits = line.qty;
    else if (line.sku === "rtu-gal") priced += 29 * line.qty;
    else if (line.sku === "rtu-pail") priced += 129 * line.qty;
    else quote = true;
  });
  if (kits) priced += (kits >= 3 ? 79 : kits >= 2 ? 89 : 99) * kits;
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  pill.textContent = !count ? "$0" : priced ? "$" + priced.toLocaleString("en-US") : quote ? "Quote" : "$0";
}
async function addKits(qty) {
  const lines = readLines().map((line) => ({ sku: line.sku, qty: line.qty }));
  const found = lines.find((line) => line.sku === "kit");
  if (found) found.qty = Math.min(200, found.qty + qty);
  else lines.push({ sku: "kit", qty });
  try {
    const cart = await post("api/cart", { lines });
    state.lines = cart.lines.map((line) => ({ sku: line.sku, qty: line.qty }));
    localStorage.setItem("px-lines", JSON.stringify(state.lines));
    paintPill(cart);
    toast("Added " + qty + (qty === 1 ? " kit." : " kits."));
  } catch (error) {
    state.lines = lines;
    localStorage.setItem("px-lines", JSON.stringify(lines));
    paintPill(null);
    toast(error.message + " The kits are on this order anyway.");
  }
  render();
}

function back(screen, label) {
  return el("button", { type: "button", class: "text-back", "data-act": "go", "data-screen": screen }, label);
}
function banner() {
  if (!state.rinseEnd && !state.rinseDone) return null;
  if (state.screen === "rinse") return null;
  const text = state.rinseDone ? "Time to rinse." : "Dwell " + mmss(state.rinseLeft);
  return el("div", { class: "banner no-print" }, [
    text,
    el("button", { type: "button", class: "text-back", "data-act": "go", "data-screen": "rinse" }, "Open timer")
  ]);
}

function screenHome() {
  const dwell = state.rinseDone ? "Time to rinse" : state.rinseEnd ? mmss(state.rinseLeft) + " left" : "15 to 45 minutes";
  const tiles = [
    ["Chart", "Part A, water, then Part B", "chart"],
    ["Coverage", "Square feet into kits", "coverage"],
    ["Dwell", dwell, "rinse"],
    ["Surfaces", "Which strength for the job", "jobs"],
    ["Measure", "Lengths, then a roof pitch", "measure"],
    ["Price", "What the job should bring", "price"],
    ["Safety", "35% and Part B", "safety"],
    ["Ask", "Ratio, PPE, sprayer", "ask"]
  ];
  return el("div", {}, [
    banner(),
    el("p", { class: "kicker" }, [el("span", { class: "live-dot" }), "Field app"]),
    el("h1", { class: "app-title" }, "On the truck."),
    el("p", { class: "app-copy" }, "Mix the chart, time the dwell, and put the kits on the same order as the site. Part A, then water, then Part B."),
    el("div", { class: "tiles" }, tiles.map(([name, blurb, screen]) => el("button", { type: "button", class: "tile", "data-act": "go", "data-screen": screen }, [
      el("b", {}, name),
      el("span", {}, blurb)
    ])))
  ]);
}

function screenChart() {
  const level = LEVELS[state.level];
  const plan = dose(level, state.finishedGal);
  const presets = [1, 2, 5, 10];
  const order = plan.leftover > 0.05
    ? "Order " + plan.kits + (plan.kits === 1 ? " kit. About " : " kits. About ") + fmtGal(plan.leftover) + " of Part A left over."
    : "Order " + plan.kits + (plan.kits === 1 ? " kit. That uses whole kits." : " kits. That uses whole kits.");
  return el("div", { class: "chart-grid" }, [
    el("div", {}, [
      banner(),
      el("p", { class: "kicker" }, "Mix chart"),
      el("h1", { class: "app-title" }, level.ratio),
      el("p", { class: "app-copy" }, level.name + ". " + level.desc),
      el("div", { class: "picks", style: "margin-top:14px" }, LEVELS.map((item, index) => el("button", {
        type: "button", class: item.verified ? "pick" : "pick pick-hot", "data-act": "level", "data-i": index,
        ariaPressed: index === state.level
      }, item.ratio + (item.verified ? "" : " spot")))),
      level.verified ? null : el("p", { class: "warn" }, "1:1 is not on the label. Spot work only, full eye and face protection, and never on wood, natural stone, or vinyl siding."),
      el("label", { class: "field", for: "gallons" }, "Finished gallons"),
      el("div", { class: "picks" }, presets.map((gal) => el("button", {
        type: "button", class: "pick", "data-act": "gal", "data-gal": gal,
        ariaPressed: state.finishedGal === gal
      }, gal + " gal"))),
      el("input", { id: "gallons", type: "number", min: "0.5", max: "500", step: "0.5", value: String(state.finishedGal), inputmode: "decimal", style: "margin-top:8px" }),
      el("p", { class: "fine" }, "The jug label also lists about 6, 8, and 12 oz of Part B per finished gallon. This chart uses the batch method: one 32 oz bottle for each gallon of Part A.")
    ]),
    el("div", { class: "card" }, [
      el("p", { class: "kicker" }, level.ratio + " · " + fmtGal(state.finishedGal)),
      el("div", { class: "dose-bar", "aria-hidden": "true" }, [
        el("i", { class: "a", style: "flex:" + (1) }),
        el("i", { class: "w", style: "flex:" + level.water }),
        el("i", { class: "b", style: "flex:" + (level.boz / 128).toFixed(3) })
      ]),
      el("div", { class: "dose-grid" }, [
        ["Part A", fmtOz(plan.partAOz)],
        ["Water", fmtOz(plan.waterOz)],
        [partBLabel(plan.partB), partBAmount(plan.partB)]
      ].map(([name, amount]) => el("div", {}, [el("strong", {}, amount), el("span", {}, name)]))),
      el("p", { class: "app-copy" }, order + " " + level.job),
      el("ol", { class: "mix-steps" }, [
        ["01", "Part A into a clean plastic container."],
        ["02", "Clean water next. Not well water. Dilute before any Part B."],
        ["03", "Part B last, poured slowly. Never into straight concentrate."],
        ["04", "Stir about a minute. Spray with no raw metal in the wetted parts."]
      ].map(([num, text]) => el("li", {}, [el("b", {}, num), el("span", {}, text)]))),
      el("div", { class: "actions no-print" }, [
        el("button", { type: "button", class: "btn btn-solid", "data-act": "add-chart" }, "Add " + plan.kits + (plan.kits === 1 ? " kit" : " kits")),
        el("button", { type: "button", class: "btn btn-ghost", "data-act": "stir" }, state.stirEnd ? "Stirring " + mmss(state.stirLeft) : "Start 1-minute stir"),
        el("button", { type: "button", class: "btn btn-ghost", "data-act": "print" }, "Print")
      ]),
      el("p", { class: "fine" }, el("button", { type: "button", class: "text-back", "data-act": "go", "data-screen": "jobs" }, "Surfaces for these ratios"))
    ])
  ]);
}

function screenJobs() {
  return el("div", {}, [
    banner(),
    back("tools", "Tools"),
    el("p", { class: "kicker" }, "Surface guide"),
    el("h1", { class: "app-title" }, "What gets which ratio."),
    el("p", { class: "app-copy" }, "Test a hidden spot. If you are unsure, start weaker and step up."),
    el("div", { class: "picks", style: "margin-top:14px" }, [
      el("button", { type: "button", class: "pick", "data-act": "filter", "data-filter": "all", ariaPressed: state.filter === "all" || !state.filter }, "All")
    ].concat(LEVELS.map((level, index) => el("button", {
      type: "button", class: level.verified ? "pick" : "pick pick-hot", "data-act": "filter", "data-filter": String(index),
      ariaPressed: String(state.filter) === String(index)
    }, level.ratio)))),
    LEVELS.map((level, index) => {
      if (state.filter != null && state.filter !== "all" && String(state.filter) !== String(index)) return null;
      return el("section", { class: "card" }, [
        el("p", { class: "kicker" }, level.ratio + (level.verified ? "" : " · not on the label")),
        el("h2", {}, level.name),
        el("p", { class: "app-copy" }, level.desc),
        el("div", {}, level.apps.map(([name, how]) => el("div", { class: "job" }, [
          el("b", {}, name),
          el("span", {}, how)
        ]))),
        el("button", { type: "button", class: "text-back", "data-act": "level-go", "data-i": index }, "Open " + level.ratio + " on the chart")
      ]);
    })
  ]);
}

function screenTools() {
  const dwell = state.rinseDone ? "Time to rinse" : state.rinseEnd ? mmss(state.rinseLeft) : "15–45 min";
  const items = [
    ["Coverage", "Square feet to Part A, water, Part B", "coverage"],
    ["Area measure", "Width, length, and how many", "measure"],
    ["Roof pitch", "Footprint times the pitch factor", "roof"],
    ["Dwell timer", dwell, "rinse"],
    ["Price the job", "Rates, product, and what is left", "price"],
    ["Surfaces", "The ratio list", "jobs"]
  ];
  return el("div", {}, [
    banner(),
    el("p", { class: "kicker" }, "Tools"),
    el("h1", { class: "app-title" }, "Before you mix."),
    el("div", { class: "tool-list" }, items.map(([name, blurb, screen]) => el("button", { type: "button", "data-act": "go", "data-screen": screen }, [
      el("span", {}, name),
      el("small", {}, blurb)
    ])))
  ]);
}

function screenCoverage() {
  const math = coverageMath();
  const { surface, level, plan } = math;
  return el("div", { class: "split cov-layout" }, [
    el("div", { class: "cov-intro" }, [
      banner(),
      back("tools", "Tools"),
      el("p", { class: "kicker" }, "Coverage"),
      el("h1", { class: "app-title" }, state.sqft.toLocaleString("en-US") + " sq ft"),
      el("p", { class: "app-copy" }, "About " + surface.cov + " sq ft per gallon of finished mix on " + surface.name.toLowerCase() + ". These rates are field estimates, not a published coverage number.")
    ]),
    el("div", { class: "cov-controls" }, [
      el("label", { class: "field", for: "sqft" }, "Square feet"),
      el("input", { id: "sqft", type: "number", min: "50", max: "50000", step: "10", value: String(state.sqft) }),
      el("div", { class: "picks", style: "margin-top:8px" }, [500, 1200, 2500, 5000].map((value) => el("button", {
        type: "button", class: "pick", "data-act": "sqft", "data-sqft": value, ariaPressed: state.sqft === value
      }, value.toLocaleString("en-US")))),
      el("p", { class: "field" }, "Surface"),
      el("div", { class: "picks" }, SURFACES.map((item, index) => el("button", {
        type: "button", class: "pick", "data-act": "surface", "data-i": index, ariaPressed: index === state.surface
      }, item.name))),
      el("p", { class: "field" }, "Strength"),
      el("div", { class: "picks" }, LEVELS.map((item, index) => el("button", {
        type: "button", class: item.verified ? "pick" : "pick pick-hot", "data-act": "cov", "data-i": index, ariaPressed: index === state.covLevel
      }, item.ratio)))
    ]),
    el("div", { class: "card" }, [
      el("p", { class: "kicker" }, level.ratio + " · " + surface.name),
      el("div", { class: "dose-grid" }, [
        ["Finished", fmtOz(math.finishedGal * 128)],
        ["Part A", fmtOz(plan.partAOz)],
        ["Water", fmtOz(plan.waterOz)],
        [partBLabel(plan.partB), partBAmount(plan.partB)],
        ["Kits", String(plan.kits)]
      ].map(([name, amount]) => el("div", {}, [el("strong", {}, amount), el("span", {}, name)]))),
      el("p", { class: "fine" }, "Order " + plan.kits + (plan.kits === 1 ? " kit" : " kits") + ". Water first, then Part B."),
      el("div", { class: "actions no-print" }, [
        el("button", { type: "button", class: "btn btn-solid", "data-act": "add-cov" }, "Add " + plan.kits + (plan.kits === 1 ? " kit" : " kits")),
        el("button", { type: "button", class: "btn btn-ghost", "data-act": "go", "data-screen": "price" }, "Price this job")
      ])
    ])
  ]);
}

function screenMeasure() {
  const rows = areaRows();
  const horizontal = rows.filter((row) => !row.kind.vertical).reduce((sum, row) => sum + row.sq, 0);
  const vertical = rows.filter((row) => row.kind.vertical).reduce((sum, row) => sum + row.sq, 0);
  const total = horizontal + vertical;
  const pavers = rows.filter((row) => /paver/i.test(row.kind.name)).reduce((sum, row) => sum + row.sq, 0);
  return el("div", {}, [
    banner(),
    back("tools", "Tools"),
    el("p", { class: "kicker" }, "Area measure"),
    el("h1", { class: "app-title" }, total.toLocaleString("en-US") + " sq ft"),
    el("div", { class: "stats-line" }, [
      [horizontal, "Horizontal"],
      [vertical, "Vertical"]
    ].map(([value, label]) => el("div", {}, [el("strong", {}, value.toLocaleString("en-US")), el("span", {}, label)]))),
    el("div", {}, rows.map((row, index) => el("div", { class: "area" }, [
      el("div", { class: "area-head" }, [
        el("button", { type: "button", class: "pick", "data-act": "cycle", "data-i": index }, row.kind.name),
        state.areas.length > 1 ? el("button", { type: "button", class: "text-back", "data-act": "remove-area", "data-i": index }, "Remove") : null
      ]),
      el("div", { class: "row-3" }, [
        field(row.kind.vertical ? "Height, ft" : "Width, ft", "w-" + index, row.w, index, "w"),
        field("Length, ft", "l-" + index, row.l, index, "l"),
        field("How many", "q-" + index, row.qty, index, "qty")
      ]),
      el("p", { class: "fine" }, row.sq.toLocaleString("en-US") + " sq ft")
    ]))),
    el("p", { class: "field" }, "Add an area"),
    el("div", { class: "picks" }, AREA_KINDS.map((kind, index) => el("button", {
      type: "button", class: "pick", "data-act": "add-area", "data-i": index
    }, kind.name))),
    pavers ? el("p", { class: "fine" }, Math.ceil(pavers / 50) + " bags of polymeric sand if you re-sand, and about " + Math.ceil(pavers / 100) + " gal of sealer. That is separate from the cleaner.") : null,
    el("div", { class: "actions" }, [
      el("button", { type: "button", class: "btn btn-solid", "data-act": "use-measure", disabled: total < 50 ? "disabled" : null }, "Use " + total.toLocaleString("en-US") + " sq ft"),
      el("button", { type: "button", class: "btn btn-ghost", "data-act": "go", "data-screen": "roof" }, "Roof pitch")
    ])
  ]);
}
function field(label, id, value, index, key) {
  return el("label", {}, [
    el("span", { class: "field" }, label),
    el("input", { id, type: "number", min: "0", step: "0.5", value: String(value), "data-area": index, "data-key": key })
  ]);
}

function screenRoof() {
  const roof = roofMath();
  return el("div", { class: "split" }, [
    el("div", {}, [
      banner(),
      back("measure", "Measure"),
      el("p", { class: "kicker" }, "Roof pitch"),
      el("h1", { class: "app-title" }, state.pitch + ":12"),
      el("p", { class: "app-copy" }, roof.name + " " + roof.deg + "°. Aerial measurement is not on this preview. Enter the footprint and the pitch."),
      el("label", { class: "field", for: "pitch" }, "Pitch"),
      el("input", { id: "pitch", type: "range", min: "0", max: "18", step: "1", value: String(state.pitch) }),
      el("label", { class: "field", for: "footprint" }, "Footprint, square feet"),
      el("input", { id: "footprint", type: "number", min: "100", max: "60000", step: "10", value: String(state.footprint) }),
      el("div", { class: "actions no-print" }, [
        el("button", { type: "button", class: "btn btn-ghost", "data-act": "pitch-live" }, state.pitchLive ? "Stop the phone sensor" : "Read pitch from the phone")
      ])
    ]),
    el("div", { class: "card" }, [
      el("div", { class: "stats-line" }, [
        [roof.sqft.toLocaleString("en-US"), "Roof sq ft"],
        [String(roof.squares), "Squares"],
        ["×" + (Math.round(roof.factor * 100) / 100), "Pitch factor"]
      ].map(([value, label]) => el("div", {}, [el("strong", {}, value), el("span", {}, label)]))),
      el("div", { class: "actions" }, [
        el("button", { type: "button", class: "btn btn-solid", "data-act": "use-roof" }, "Use this roof in coverage")
      ]),
      el("p", { class: "fine" }, "Roofs are a 1:4 job unless the growth is heavy. Not galvanized, and not bare aluminum.")
    ])
  ]);
}

function priceMath() {
  const math = coverageMath();
  const base = state.pj.base == null ? BASE_RATES[state.surface] : Number(state.pj.base);
  const kitsUsed = math.plan.partAGal;
  const product = kitsUsed * Number(state.pj.kitPrice);
  const price = Math.round(state.sqft * (base + Number(state.pj.adder)));
  const labor = Number(state.pj.hours) * Number(state.pj.rate) * Number(state.pj.crew);
  const commission = price * (Number(state.pj.commPct) / 100);
  const expenses = product + labor + Number(state.pj.fuel) + Number(state.pj.other) + commission;
  const profit = price - expenses;
  const perSqft = state.sqft ? product / state.sqft : 0;
  const short = perSqft > Number(state.pj.adder);
  const suggest = Math.ceil((perSqft + 0.1) * 20) / 20;
  return { math, base, product, price, labor, commission, expenses, profit, perSqft, short, suggest, kitsUsed };
}
function screenPrice() {
  const p = priceMath();
  const num = (id, label, value, step) => el("label", {}, [
    el("span", { class: "field" }, label),
    el("input", { id, type: "number", step: step || "1", value: String(value), "data-pj": id })
  ]);
  return el("div", { class: "split" }, [
    el("div", {}, [
      banner(),
      back("coverage", "Coverage"),
      el("p", { class: "kicker" }, "Price the job"),
      el("h1", { class: "app-title" }, money(p.price)),
      el("p", { class: "app-copy" }, SURFACES[state.surface].name + ", " + state.sqft.toLocaleString("en-US") + " sq ft, " + LEVELS[state.covLevel].ratio + ". Rates are Southwest Florida starting points for the cleaning itself. Change them."),
      el("div", { class: "row-2" }, [
        num("base", "Base $ / sq ft (" + BASE_RANGES[state.surface] + ")", p.base, "0.01"),
        num("adder", "PeroXcity adder $ / sq ft", state.pj.adder, "0.01"),
        num("kitPrice", "Your kit cost $", state.pj.kitPrice, "1"),
        num("hours", "Hours", state.pj.hours, "0.5"),
        num("rate", "Labor $ / hour", state.pj.rate, "1"),
        num("crew", "Crew", state.pj.crew, "1"),
        num("fuel", "Fuel $", state.pj.fuel, "1"),
        num("other", "Other $", state.pj.other, "1"),
        num("commPct", "Commission %", state.pj.commPct, "1")
      ]),
      p.short ? el("p", { class: "warn" }, "Product alone is $" + p.perSqft.toFixed(2) + " a square foot. An adder near $" + p.suggest.toFixed(2) + " covers it and leaves something.") : el("p", { class: "fine" }, "The adder covers the product on this one.")
    ]),
    el("div", { class: "card" }, [
      el("p", { class: "price-out" }, money(p.profit)),
      el("p", { class: "fine" }, "Left after product, labor, fuel, and commission. " + (p.price ? Math.round(p.profit / p.price * 100) : 0) + "% of the price."),
      el("div", { class: "price-meta" }, [
        [money(p.price), "Price"],
        [money(p.product), "Product"],
        [money(p.labor), "Labor"],
        [p.kitsUsed.toFixed(2) + " gal A", "Part A used"],
        [money(p.expenses), "All costs"],
        [Number(state.pj.hours) ? money(p.profit / Number(state.pj.hours)) : "—", "Per hour"]
      ].map(([value, label]) => el("div", {}, [el("b", {}, value), el("span", {}, label)]))),
      el("div", { class: "actions no-print" }, [
        el("button", { type: "button", class: "btn btn-solid", "data-act": "save-job" }, "Save this job"),
        el("button", { type: "button", class: "btn btn-ghost", "data-act": "export-jobs" }, "Download CSV"),
        p.short ? el("button", { type: "button", class: "btn btn-ghost", "data-act": "use-suggest" }, "Use $" + p.suggest.toFixed(2) + " adder") : null
      ]),
      el("p", { class: "fine" }, state.savedJobs ? state.savedJobs + " saved on this phone." : "Nothing saved yet.")
    ])
  ]);
}

function screenRinse() {
  const running = state.rinseEnd > 0;
  const left = running ? state.rinseLeft : state.rinseMin * 60;
  const status = state.rinseDone ? "Time to rinse" : running ? "Keep it wet" : "Ready";
  const note = state.rinseDone
    ? "Rinse now. Hose or a pressure washer on a low setting. Do not let it dry."
    : running
      ? "Mist it if the foam starts to disappear. Stop early if you rinse before the clock."
      : "Spray a dry surface, then start. Warm and dry can be 15 minutes. Cool or humid days need the long end.";
  return el("div", {}, [
    back("tools", "Tools"),
    el("p", { class: "kicker" }, "Dwell"),
    el("h1", { class: "app-title" }, status),
    el("p", { class: "clock", id: "clock" }, mmss(left)),
    el("p", { class: "app-copy" }, note),
    el("div", { class: "picks", style: "margin-top:12px" }, [15, 20, 30, 45].map((min) => el("button", {
      type: "button", class: "pick", "data-act": "rinse-min", "data-min": min,
      ariaPressed: state.rinseMin === min && !running, disabled: running ? "disabled" : null
    }, min + " min"))),
    el("label", { class: "field", for: "rinse-custom" }, "Other minutes"),
    el("input", { id: "rinse-custom", type: "number", min: "1", max: "120", step: "1", value: String(state.rinseMin), disabled: running ? "disabled" : null }),
    el("div", { class: "actions" }, [
      el("button", { type: "button", class: "btn btn-solid", "data-act": running ? "rinse-stop" : "rinse-start" }, running ? "Stop" : state.rinseDone ? "Reset" : "Start " + state.rinseMin + "-minute dwell")
    ]),
    el("p", { class: "fine" }, "The clock keeps time if the screen sleeps, as long as this page stays open. Allow notifications if you want a buzz when it is time to rinse.")
  ]);
}

function screenAsk() {
  const prompts = ["What strength for a roof?", "How much Part B for 3 kits?", "Can I use this on cedar?", "Crawl space PPE?"];
  return el("div", {}, [
    banner(),
    el("p", { class: "kicker" }, "Ask"),
    el("h1", { class: "app-title" }, "From the label."),
    el("div", { class: "log", id: "log" }, state.msgs.map((msg) => el("p", { class: "bubble " + (msg.role === "user" ? "user" : "assistant") }, msg.text))),
    el("div", { class: "picks", style: "margin-top:12px" }, prompts.map((prompt) => el("button", {
      type: "button", class: "pick", "data-act": "suggest", "data-q": prompt
    }, prompt))),
    el("form", { class: "ask-form", id: "ask-form" }, [
      el("input", { id: "draft", value: state.draft, placeholder: "A surface, a ratio, PPE…", autocomplete: "off" }),
      el("button", { type: "submit", class: "btn btn-solid" }, "Send")
    ]),
    el("p", { class: "fine" }, [
      "Not a technician. Call ",
      el("a", { href: "tel:18882536962" }, "1-888-253-6962"),
      " or ",
      el("a", { href: "chat.html" }, "ask Oxi to build the order"),
      "."
    ])
  ]);
}

function screenSafety() {
  const cards = [
    ["Equipment", "No raw metal in the wetted parts. Plastic, stainless, Viton, and EPDM are fine. Flush bleach out of the lines first. Do not cap a container of activated mix."],
    ["Enclosed spaces", "Crawl spaces and basements need a respirator and ventilation. HEPA the debris where you cannot rinse."],
    ["Part A", "35% hydrogen peroxide. Oxidizer. It can intensify fire, harms you if swallowed or inhaled, and causes severe skin burns and eye damage. Original vented container. Away from heat and combustibles."],
    ["Part B", "Accelerator. Severe skin burns and eye damage. Harmful if swallowed. May be corrosive to metals. It goes in last, slowly, and only after Part A is diluted."],
    ["Water", "Clean water. Well water works against the mix."],
    ["Method", "Start weaker if you are unsure. Test a hidden spot. Do not let the mix dry on the surface."],
    ["If someone is hurt", "Skin or eyes: rinse with water for several minutes and get medical help. Swallowed: rinse the mouth, do not induce vomiting, call Poison Control or a doctor."]
  ];
  return el("div", {}, [
    back("more", "More"),
    el("p", { class: "danger-flag" }, "Danger"),
    el("h1", { class: "app-title" }, "Treat both bottles as corrosives."),
    cards.map(([title, body]) => el("section", { class: "card" }, [el("h2", {}, title), el("p", { class: "app-copy" }, body)])),
    el("div", { class: "actions" }, [
      el("a", { class: "btn btn-solid", href: "tel:18002221222" }, "Poison Control"),
      el("a", { class: "btn btn-ghost", href: "tel:18882536962" }, "PeroXcity")
    ]),
    el("p", { class: "fine" }, "Read the label and the SDS that ship with the kit. This screen is a reminder, not the document.")
  ]);
}

function screenMore() {
  return el("div", {}, [
    banner(),
    el("p", { class: "kicker" }, "More"),
    el("h1", { class: "app-title" }, "The rest of the truck."),
    el("div", { class: "tool-list" }, [
      el("button", { type: "button", "data-act": "go", "data-screen": "safety" }, [el("span", {}, "Safety"), el("small", {}, "35%, Part B, poison control")]),
      el("a", { href: "buy.html" }, [el("span", {}, "Order"), el("small", {}, "Review the kit on the buy page")]),
      el("a", { href: "chat.html" }, [el("span", {}, "Oxi"), el("small", {}, "Build the order in words")]),
      el("a", { href: "tel:18882536962" }, [el("span", {}, "Call"), el("small", {}, "1-888-253-6962")])
    ]),
    el("section", { class: "card" }, [
      el("h2", {}, "On the home screen"),
      el("p", { class: "app-copy" }, "On Android, open this page in Chrome and choose Add to Home screen. On iPhone, open it in Safari, tap Share, then Add to Home Screen. It runs from this site. No store install."),
      el("p", { class: "fine" }, "Rain alerts and satellite roof measurement need the production property service. They are not in this local preview. The chart, coverage, timer, and order are.")
    ])
  ]);
}

const VIEWS = {
  home: screenHome, chart: screenChart, tools: screenTools, jobs: screenJobs,
  coverage: screenCoverage, measure: screenMeasure, roof: screenRoof, price: screenPrice,
  rinse: screenRinse, ask: screenAsk, safety: screenSafety, more: screenMore
};

function render() {
  const active = document.activeElement;
  const focusId = active && stage.contains(active) ? active.id : "";
  const start = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
  const end = active && typeof active.selectionEnd === "number" ? active.selectionEnd : null;
  const view = VIEWS[state.screen] || screenHome;
  stage.replaceChildren(view());
  document.querySelectorAll(".app-tabs button").forEach((button) => {
    const on = button.dataset.screen === tabFor(state.screen);
    if (on) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (!focusId) return;
  const next = document.getElementById(focusId);
  if (!next) return;
  next.focus();
  if (start != null && next.setSelectionRange) {
    try { next.setSelectionRange(start, end); } catch (error) { /* number inputs */ }
  }
}

function typing() {
  const active = document.activeElement;
  return active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA");
}
function tick() {
  let changed = false;
  if (state.stirEnd) {
    const left = Math.max(0, Math.ceil((state.stirEnd - Date.now()) / 1000));
    if (left !== state.stirLeft) { state.stirLeft = left; changed = true; }
    if (left === 0) {
      state.stirEnd = 0;
      changed = true;
      try { if (navigator.vibrate) navigator.vibrate(120); } catch (error) { /* ignore */ }
    }
  }
  if (state.rinseEnd) {
    const left = Math.max(0, Math.ceil((state.rinseEnd - Date.now()) / 1000));
    if (left !== state.rinseLeft) { state.rinseLeft = left; changed = true; }
    if (left === 0) {
      state.rinseEnd = 0;
      state.rinseDone = true;
      changed = true;
      localStorage.removeItem("px-rinse-end");
      $("live").textContent = "Time to rinse. Do not let it dry.";
      try { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); } catch (error) { /* ignore */ }
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("PeroXcity: time to rinse", { body: "Dwell time is up. Rinse now.", tag: "px-rinse" });
        }
      } catch (error) { /* ignore */ }
    }
  }
  if (changed && !typing()) render();
}

function numberFrom(input, min, max, fallback) {
  const value = Number(input.value);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}
function onAsk(text) {
  const q = (text || "").trim();
  if (!q) return;
  state.msgs.push({ role: "user", text: q });
  state.draft = "";
  state.msgs.push({ role: "assistant", text: answer(q) });
  render();
  const log = $("log");
  if (log) log.scrollTop = log.scrollHeight;
}
function answer(q) {
  const t = q.toLowerCase();
  if (/roof|shingle/.test(t)) return "Roofs are a 1:4 job: 1 gallon of Part A, 4 gallons of water, then 32 oz of Part B, slowly. Low pressure. Not galvanized and not bare aluminum. Test a hidden spot. Heavy growth can step up to 1:3.";
  if (/part b|activator|accelerator|32/.test(t)) return "Part B is 32 oz for every gallon of Part A, added last and slowly. Three kits are 96 oz. Water goes in before Part B. Pouring it into straight concentrate ruins the batch.";
  if (/cedar|wood|deck|fence/.test(t)) return "Wood is on the 1:4 list. Start there, keep it wet, and rinse. Do not use 1:1 on wood.";
  if (/paver|concrete|travertine|pool/.test(t)) return "Pavers, concrete, travertine, and pool decks start at 1:4. Step to 1:3 for heavy organic growth. Dwell 15 to 45 minutes and do not let it dry.";
  if (/crawl|basement|enclosed|respirator/.test(t)) return "Enclosed spaces: 1:3 for organic growth, 1:2 before encapsulation. Respirator, goggles, and chemical-resistant gloves. Ventilate. HEPA what you cannot rinse.";
  if (/dwell|how long|wait|minute/.test(t)) return "15 to 45 minutes. Hot and dry can be the short end. Cool or humid needs the long end. Keep the surface wet, then rinse with light pressure.";
  if (/metal|aluminum|galvan|gutter|sprayer|bleach/.test(t)) return "No raw metal in the sprayer. Plastic, stainless, Viton, and EPDM are fine. Flush bleach out first. Do not spray galvanized metal or bare aluminum. Test painted metal in a hidden spot.";
  if (/grout|urine|pet/.test(t)) return "Pet odor and urine in grout: 1:3. Saturate, dwell 15 to 30 minutes, then extract or rinse. A set-in spot can go to 1:1 only as a spot treatment.";
  if (/kit|order|price|\$/.test(t)) return "A kit is $99, $89 each for 2, and $79 each for 3 or more. One kit is 1 gallon of Part A and 32 oz of Part B. Open the order to add them, or tell Oxi on the main page.";
  if (/hood|dumpster|grease|bio/.test(t)) return "Hoods, dumpsters, heavy grease, and bio work are 1:2. Full PPE, and contain the runoff. 1:1 is only for a small spot that 1:2 did not move, and it is not on the label.";
  return "I don't have that from the label or this chart. Call 1-888-253-6962.";
}

function saveJob() {
  const p = priceMath();
  const job = {
    at: new Date().toISOString(),
    surface: SURFACES[state.surface].name,
    sqft: state.sqft,
    strength: LEVELS[state.covLevel].ratio,
    baseRate: p.base,
    adder: Number(state.pj.adder),
    price: Math.round(p.price),
    kitsUsed: Math.round(p.kitsUsed * 100) / 100,
    kitPrice: Number(state.pj.kitPrice),
    productCost: Math.round(p.product),
    labor: Math.round(p.labor),
    profit: Math.round(p.profit)
  };
  let list = [];
  try { list = JSON.parse(localStorage.getItem("px-profit-jobs") || "[]"); } catch (error) { list = []; }
  list.unshift(job);
  localStorage.setItem("px-profit-jobs", JSON.stringify(list.slice(0, 200)));
  state.savedJobs = Math.min(200, list.length);
  saveApp();
  toast("Saved on this phone.");
  render();
}
function exportJobs() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem("px-profit-jobs") || "[]"); } catch (error) { list = []; }
  if (!list.length) { toast("Save a job first."); return; }
  const cols = Object.keys(list[0]);
  const csv = [cols.join(",")].concat(list.map((job) => cols.map((key) => JSON.stringify(job[key] == null ? "" : job[key])).join(","))).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "peroxcity-jobs.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function onOrient(event) {
  if (event.beta == null) return;
  const abs = Math.abs(event.beta);
  const deg = abs > 90 ? 180 - abs : abs;
  const pitch = Math.max(0, Math.min(18, Math.round(Math.tan(deg * Math.PI / 180) * 12)));
  if (pitch === state.pitch) return;
  state.pitch = pitch;
  saveApp();
  if (!typing()) render();
}
function togglePitch() {
  if (state.pitchLive) {
    window.removeEventListener("deviceorientation", onOrient);
    state.pitchLive = false;
    render();
    return;
  }
  const start = () => {
    window.addEventListener("deviceorientation", onOrient);
    state.pitchLive = true;
    render();
  };
  if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission().then((result) => { if (result === "granted") start(); }).catch(() => {});
  } else start();
}

function handleClick(event) {
  const target = event.target.closest("[data-act]");
  if (!target) return;
  const act = target.dataset.act;
  const index = Number(target.dataset.i);
  if (act === "go") go(target.dataset.screen);
  else if (act === "level") { state.level = index; saveApp(); render(); }
  else if (act === "level-go") { state.level = index; saveApp(); go("chart"); }
  else if (act === "gal") { state.finishedGal = Number(target.dataset.gal); saveApp(); render(); }
  else if (act === "add-chart") {
    const field = $("gallons");
    if (field) state.finishedGal = numberFrom(field, 0.5, 500, state.finishedGal);
    saveApp();
    addKits(dose(LEVELS[state.level], state.finishedGal).kits);
  }
  else if (act === "add-cov") addKits(coverageMath().plan.kits);
  else if (act === "stir") {
    if (state.stirEnd) state.stirEnd = 0;
    else { state.stirEnd = Date.now() + 60000; state.stirLeft = 60; }
    render();
  }
  else if (act === "print") window.print();
  else if (act === "filter") { state.filter = target.dataset.filter; render(); }
  else if (act === "sqft") { state.sqft = Number(target.dataset.sqft); saveApp(); render(); }
  else if (act === "surface") {
    state.surface = index;
    state.covLevel = SURFACES[index].level;
    state.pj.base = null;
    saveApp();
    render();
  }
  else if (act === "cov") { state.covLevel = index; saveApp(); render(); }
  else if (act === "cycle") {
    state.areas[index].kind = (state.areas[index].kind + 1) % AREA_KINDS.length;
    saveApp();
    render();
  }
  else if (act === "remove-area") {
    if (state.areas.length === 1) return;
    state.areas.splice(index, 1);
    saveApp();
    render();
  }
  else if (act === "add-area") {
    const vertical = AREA_KINDS[index].vertical;
    state.areas.push({ kind: index, w: vertical ? 8 : 10, l: 20, qty: 1 });
    saveApp();
    render();
  }
  else if (act === "use-measure") {
    const rows = areaRows();
    const total = rows.reduce((sum, row) => sum + row.sq, 0);
    const pavers = rows.filter((row) => /paver/i.test(row.kind.name)).reduce((sum, row) => sum + row.sq, 0);
    state.sqft = Math.max(50, total);
    state.surface = pavers >= total / 2 ? 2 : 0;
    state.covLevel = SURFACES[state.surface].level;
    saveApp();
    go("coverage");
  }
  else if (act === "use-roof") {
    state.sqft = Math.max(50, roofMath().sqft);
    state.surface = 3;
    state.covLevel = SURFACES[3].level;
    saveApp();
    go("coverage");
  }
  else if (act === "pitch-live") togglePitch();
  else if (act === "rinse-min") { state.rinseMin = Number(target.dataset.min); state.rinseDone = false; render(); }
  else if (act === "rinse-start") {
    if (state.rinseDone) { state.rinseDone = false; render(); return; }
    try {
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    } catch (error) { /* ignore */ }
    state.rinseEnd = Date.now() + state.rinseMin * 60000;
    state.rinseLeft = state.rinseMin * 60;
    state.rinseDone = false;
    localStorage.setItem("px-rinse-end", String(state.rinseEnd));
    render();
  }
  else if (act === "rinse-stop") {
    state.rinseEnd = 0;
    state.rinseDone = false;
    localStorage.removeItem("px-rinse-end");
    render();
  }
  else if (act === "suggest") onAsk(target.dataset.q);
  else if (act === "save-job") saveJob();
  else if (act === "export-jobs") exportJobs();
  else if (act === "use-suggest") {
    state.pj.adder = priceMath().suggest;
    saveApp();
    render();
  }
}

function handleChange(event) {
  const input = event.target;
  if (input.id === "gallons") state.finishedGal = numberFrom(input, 0.5, 500, state.finishedGal);
  else if (input.id === "sqft") state.sqft = Math.round(numberFrom(input, 50, 50000, state.sqft));
  else if (input.id === "footprint") state.footprint = Math.round(numberFrom(input, 100, 60000, state.footprint));
  else if (input.id === "pitch") {
    state.pitch = Math.round(numberFrom(input, 0, 18, state.pitch));
    if (state.pitchLive) {
      window.removeEventListener("deviceorientation", onOrient);
      state.pitchLive = false;
    }
  }
  else if (input.id === "rinse-custom") { state.rinseMin = Math.round(numberFrom(input, 1, 120, state.rinseMin)); state.rinseDone = false; }
  else if (input.dataset.area != null) {
    const area = state.areas[Number(input.dataset.area)];
    if (!area) return;
    area[input.dataset.key] = numberFrom(input, 0, 100000, area[input.dataset.key]);
  }
  else if (input.dataset.pj) {
    const key = input.dataset.pj === "base" ? "base" : input.dataset.pj;
    const limits = { base: [0, 20], adder: [0, 5], kitPrice: [1, 2000], hours: [0, 200], rate: [0, 500], crew: [1, 20], fuel: [0, 5000], other: [0, 100000], commPct: [0, 90] };
    const pair = limits[key] || [0, 100000];
    state.pj[key] = numberFrom(input, pair[0], pair[1], state.pj[key] || 0);
  }
  else return;
  saveApp();
  render();
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("px-theme", theme);
  const button = $("theme-toggle");
  const sun = theme === "sun";
  button.setAttribute("aria-pressed", sun ? "true" : "false");
  button.textContent = sun ? "Night mode" : "Sun mode";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", sun ? "#f3efe6" : "#07141c");
}

async function selfTest() {
  const lines = [];
  function check(name, actual, expected) {
    const pass = Math.abs(actual - expected) < 0.02;
    lines.push((pass ? "PASS " : "FAIL ") + name + " got " + actual + " wanted " + expected);
  }
  const five = dose(LEVELS[0], 5);
  check("1:4 5gal A", five.partAGal, 1);
  check("1:4 5gal W", five.waterOz / 128, 4);
  check("1:4 5gal B", Math.round(five.partB), 32);
  check("1:4 kits", five.kits, 1);
  const two = dose(LEVELS[2], 3);
  check("1:2 3gal A", two.partAGal, 1);
  check("1:2 3gal W", two.waterOz / 128, 2);
  check("1:2 B", Math.round(two.partB), 32);
  const three = dose(LEVELS[1], 4);
  check("1:3 4gal A", three.partAGal, 1);
  check("1:3 finished", 1 + LEVELS[1].water, 4);
  const saved = { sqft: state.sqft, surface: state.surface, covLevel: state.covLevel, pitch: state.pitch, footprint: state.footprint };
  state.sqft = 1200;
  state.surface = 2;
  state.covLevel = 1;
  const cov = coverageMath();
  check("cov gal", cov.finishedGal, 6);
  check("cov A", cov.plan.partAGal, 1.5);
  check("cov B", Math.round(cov.plan.partB), 48);
  check("cov kits", cov.plan.kits, 2);
  state.pitch = 6;
  state.footprint = 1800;
  check("roof", roofMath().sqft, 2012);
  Object.assign(state, saved);
  state.level = 0;
  state.finishedGal = 5;
  state.screen = "chart";
  render();
  const chartText = stage.textContent;
  check("dom part a", chartText.indexOf("1 gal") >= 0 ? 1 : 0, 1);
  check("dom water", chartText.indexOf("4 gal") >= 0 ? 1 : 0, 1);
  check("dom part b", chartText.indexOf("32 oz") >= 0 ? 1 : 0, 1);
  check("bottle label", chartText.indexOf("1 bottle") >= 0 ? 1 : 0, 1);
  const partBStrong = stage.querySelectorAll(".dose-grid strong")[2];
  check("b strong short", partBStrong && partBStrong.textContent === "32 oz" ? 1 : 0, 1);
  let overflow = 0;
  stage.querySelectorAll(".dose-grid div").forEach((cell) => {
    if (cell.scrollWidth > cell.clientWidth + 1) overflow += 1;
  });
  check("dose fits", overflow, 0);
  document.querySelector('.app-tabs [data-screen="home"]').click();
  stage.querySelector('[data-screen="rinse"]').click();
  check("nav rinse", stage.textContent.indexOf("minute dwell") >= 0 ? 1 : 0, 1);
  document.querySelector('.app-tabs [data-screen="chart"]').click();
  check("nav chart", stage.querySelector("h1").textContent.indexOf("1:4") >= 0 ? 1 : 0, 1);
  stage.querySelector('[data-act="stir"]').click();
  check("stir", stage.textContent.indexOf("Stirring") >= 0 ? 1 : 0, 1);
  stage.querySelector('[data-act="stir"]').click();
  check("stir off", stage.textContent.indexOf("Start 1-minute stir") >= 0 ? 1 : 0, 1);
  document.querySelector('.app-tabs [data-screen="tools"]').click();
  stage.querySelector('[data-screen="coverage"]').click();
  const covText = stage.textContent;
  check("cov dom b", covText.indexOf("48 oz") >= 0 ? 1 : 0, 1);
  check("cov bottles", covText.indexOf("1.5 bottles") >= 0 ? 1 : 0, 1);
  $("theme-toggle").click();
  check("theme sun", document.documentElement.dataset.theme === "sun" ? 1 : 0, 1);
  $("theme-toggle").click();
  check("theme night", document.documentElement.dataset.theme === "night" ? 1 : 0, 1);
  document.querySelector('.app-tabs [data-screen="home"]').click();
  stage.querySelector('[data-screen="rinse"]').click();
  stage.querySelector('[data-act="rinse-start"]').click();
  check("dwell", stage.textContent.indexOf("Stop") >= 0 ? 1 : 0, 1);
  stage.querySelector('[data-act="rinse-stop"]').click();
  localStorage.removeItem("px-rinse-end");
  const linesBefore = localStorage.getItem("px-lines");
  document.querySelector('.app-tabs [data-screen="chart"]').click();
  stage.querySelector('[data-act="add-chart"]').click();
  const started = Date.now();
  let toastNode = $("toast");
  while (Date.now() - started < 4000 && !(toastNode && toastNode.textContent.indexOf("Added") >= 0)) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    toastNode = $("toast");
  }
  check("add kit", toastNode && toastNode.textContent.indexOf("Added 1 kit") >= 0 ? 1 : 0, 1);
  check("pill", ($("cart-pill").textContent || "").indexOf("99") >= 0 ? 1 : 0, 1);
  try { await post("api/cart", { lines: [] }); } catch (error) { /* leave the desk as it was */ }
  if (linesBefore == null) localStorage.removeItem("px-lines");
  else localStorage.setItem("px-lines", linesBefore);
  state.lines = readLines();
  paintPill(null);
  const node = $("selftest");
  node.hidden = false;
  node.textContent = lines.join("\n");
}

async function boot() {
  loadApp();
  state.lines = readLines();
  paintPill(null);
  const params = new URLSearchParams(location.search);
  setTheme(params.get("theme") === "sun" || document.documentElement.dataset.theme === "sun" ? "sun" : "night");
  const hash = (location.hash || "#home").slice(1);
  go(SCREENS.has(hash) ? hash : "home", true);
  $("theme-toggle").addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "sun" ? "night" : "sun");
  });
  document.addEventListener("click", handleClick);
  if (params.has("selftest")) await selfTest();
  stage.addEventListener("change", handleChange);
  stage.addEventListener("input", (event) => {
    if (event.target.id === "pitch") handleChange(event);
    if (event.target.id === "draft") state.draft = event.target.value;
  });
  stage.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.tagName === "INPUT" && event.target.id !== "draft") event.target.blur();
  });
  stage.addEventListener("submit", (event) => {
    if (event.target.id !== "ask-form") return;
    event.preventDefault();
    onAsk(state.draft);
  });
  window.addEventListener("popstate", () => {
    const next = (location.hash || "#home").slice(1);
    state.screen = SCREENS.has(next) ? next : "home";
    render();
  });
  setInterval(tick, 250);
  post("api/cart", { lines: state.lines }).then((cart) => {
    state.lines = cart.lines.map((line) => ({ sku: line.sku, qty: line.qty }));
    localStorage.setItem("px-lines", JSON.stringify(state.lines));
    paintPill(cart);
  }).catch(() => {});
}

boot();
