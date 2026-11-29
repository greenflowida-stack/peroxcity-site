const state = {
  lines: [],
  cart: null,
  messages: [],
  suggestions: [
    "Mossy roof",
    "Restaurant hood",
    "Patio, no mixing",
    "Put 3 concentrate kits on the order."
  ],
  busy: false,
  agent: "catalog",
  mix: null
};

const $ = (id) => document.getElementById(id);

const money = (value) => {
  if (value === null || value === undefined) return "Quote";
  return "$" + Number(value).toLocaleString("en-US");
};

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

function persist() {
  localStorage.setItem("px-lines", JSON.stringify(state.lines));
}

function syncLines(cart) {
  state.cart = cart;
  state.lines = cart.lines.map((line) => ({ sku: line.sku, qty: line.qty }));
  persist();
  renderCart();
}

function renderCart() {
  const cart = state.cart || { lines: [], subtotal: 0, ship: { note: "", remaining: 1000, threshold: 1000, free: false }, summary: "" };
  const pill = $("cart-pill");
  const opener = $("open-cart");
  const count = cart.lines.reduce((sum, line) => sum + line.qty, 0);
  const pillText = cart.subtotal ? money(cart.subtotal) : count ? "Quote" : "$0";
  if (pill) pill.textContent = pillText;
  if (opener) opener.setAttribute("aria-label", `Order, ${count} items, ${pillText}`);

  const meter = cart.ship && cart.ship.threshold
    ? Math.max(0, Math.min(100, (cart.subtotal / cart.ship.threshold) * 100))
    : 0;
  const ticket = $("oxi-ticket");
  if (ticket && !cart.lines.length) {
    ticket.hidden = true;
    ticket.replaceChildren();
  } else if (ticket) {
    ticket.hidden = false;
    ticket.replaceChildren();
    const p = document.createElement("p");
    const names = cart.lines.map((line) => line.qty + " × " + line.name).join(", ");
    p.textContent = names + " · " + (cart.subtotal ? money(cart.subtotal) : "Quote");
    const bar = document.createElement("div");
    bar.className = "meter";
    const fill = document.createElement("span");
    fill.style.width = meter + "%";
    bar.appendChild(fill);
    ticket.append(p, bar);
  }

  const dock = $("dock-summary");
  if (dock) dock.textContent = cart.lines.length ? cart.summary : "Tell Oxi the job";

  const body = $("drawer-body");
  if (!body) return;
  body.replaceChildren();
  if (!cart.lines.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Nothing here yet. Tell Oxi the surface, or add a kit from the lineup.";
    body.appendChild(empty);
    return;
  }
  cart.lines.forEach((line) => {
    const row = document.createElement("div");
    row.className = "line";
    const info = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = line.name;
    const small = document.createElement("small");
    small.textContent = line.quote ? "Freight quote" : `${money(line.unit_price)} each · ${money(line.line_total)}`;
    info.append(name, small);
    const stepper = document.createElement("div");
    stepper.className = "stepper";
    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", `Fewer ${line.name}`);
    minus.addEventListener("click", () => changeQty(line.sku, line.qty - 1));
    const qty = document.createElement("span");
    qty.textContent = String(line.qty);
    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", `More ${line.name}`);
    plus.addEventListener("click", () => changeQty(line.sku, line.qty + 1));
    stepper.append(minus, qty, plus);
    row.append(info, stepper);
    body.appendChild(row);
  });
  const note = document.createElement("p");
  note.className = "ship-note";
  note.textContent = cart.ship.note;
  body.appendChild(note);
}

async function changeQty(sku, qty) {
  const lines = state.lines.filter((line) => line.sku !== sku);
  if (qty > 0) lines.push({ sku, qty });
  try {
    syncLines(await post("api/cart", { lines }));
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

function addMessage(role, text, node) {
  const wrap = document.createElement("div");
  wrap.className = "msg msg-" + role;
  const p = document.createElement("p");
  p.textContent = text;
  wrap.appendChild(p);
  if (node) wrap.appendChild(node);
  const log = $("oxi-log");
  if (!log) return;
  log.appendChild(wrap);
  log.scrollTop = log.scrollHeight;
}

function mixNode(plan) {
  const card = document.createElement("div");
  card.className = "mix-card";
  [["Part A", plan.part_a_label], ["Water", plan.water_label], ["Part B", plan.part_b_oz + " oz"]].forEach(([label, value]) => {
    const cell = document.createElement("div");
    const b = document.createElement("b");
    b.textContent = value;
    const span = document.createElement("span");
    span.textContent = label;
    cell.append(b, span);
    card.appendChild(cell);
  });
  return card;
}

function renderChips() {
  const box = $("oxi-chips");
  if (!box) return;
  box.replaceChildren();
  state.suggestions.slice(0, 4).forEach((label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => send(label));
    box.appendChild(button);
  });
}

function setBusy(busy) {
  state.busy = busy;
  const form = $("oxi-form");
  if (!form) return;
  form.querySelector("button").disabled = busy;
  $("oxi-input").disabled = busy;
  const existing = document.querySelector(".thinking");
  if (existing) existing.remove();
  if (busy) {
    const row = document.createElement("div");
    row.className = "thinking";
    row.setAttribute("aria-label", "Oxi is working");
    row.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
    $("oxi-log").appendChild(row);
    $("oxi-log").scrollTop = $("oxi-log").scrollHeight;
  }
}

async function send(text) {
  const message = text.trim();
  if (!message || state.busy || !$("oxi-input")) return;
  $("oxi-input").value = "";
  state.messages.push({ role: "user", content: message });
  addMessage("user", message);
  state.suggestions = [];
  renderChips();
  setBusy(true);
  try {
    const result = await post("api/agent", { messages: state.messages, cart: state.lines });
    state.messages.push({ role: "assistant", content: result.message });
    state.suggestions = result.suggestions || [];
    if (result.agent) setStatus(result.agent, result.warning);
    syncLines(result.cart);
    const plan = (result.events || []).find((event) => event.type === "mix");
    addMessage("assistant", result.message, plan ? mixNode(plan.plan) : null);
    if ((result.events || []).some((event) => event.type === "checkout")) openDesk();
    renderChips();
  } catch (error) {
    addMessage("assistant", error.message);
  } finally {
    setBusy(false);
    if ($("oxi-input")) $("oxi-input").focus();
  }
}

function setStatus(agent, warning) {
  state.agent = agent;
  const node = $("oxi-status");
  if (!node) return;
  if (agent === "grok") node.textContent = "Grok";
  else if (agent === "catalog-fallback") node.textContent = "Catalog";
  else node.textContent = "Catalog";
  node.title = warning || (agent === "grok"
    ? "Oxi is calling Grok with the catalog tools."
    : "Oxi is using the built-in catalog agent. Add XAI_API_KEY in .env to use Grok.");
}

function renderMix(plan) {
  state.mix = plan;
  const out = $("mix-out");
  if (!out) return;
  out.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = `${plan.ratio} · ${plan.finished_label}`;
  const p = document.createElement("p");
  p.textContent = `Part A ${plan.part_a_label}. Water ${plan.water_label}. Part B ${plan.part_b_oz} oz, after the water. ${plan.order_note}`;
  out.append(title, p);
  const add = $("add-kits");
  if (add) add.textContent = `Add ${plan.kits_to_order} kit${plan.kits_to_order === 1 ? "" : "s"}`;
}

async function refreshMix() {
  if (!$("mixer") || !$("gallons")) return;
  const picked = document.querySelector("input[name=ratio]:checked");
  if (!picked) return;
  const ratio = picked.value;
  const gallons = Number($("gallons").value);
  if (!gallons || gallons <= 0) return;
  try {
    renderMix(await post("api/mix", { ratio, finished_gallons: gallons }));
  } catch (error) {
    $("mix-out").textContent = error.message;
  }
}

function openDrawer() {
  if (!$("shade") || !$("drawer")) return;
  $("shade").hidden = false;
  $("drawer").hidden = false;
  if ($("close-cart")) $("close-cart").focus();
}
function closeDrawer() {
  if ($("drawer")) $("drawer").hidden = true;
  if ($("shade") && (!$("desk") || $("desk").hidden)) $("shade").hidden = true;
}
function openDesk() {
  if (!state.cart || !state.cart.lines.length) {
    toast("Add a product before placing the request.");
    return;
  }
  if (!$("desk") || !$("shade")) return;
  closeDrawer();
  $("shade").hidden = false;
  $("desk").hidden = false;
  const summary = $("desk-summary");
  summary.replaceChildren();
  const p = document.createElement("p");
  p.className = "ship-note";
  p.textContent = state.cart.summary;
  summary.appendChild(p);
  $("desk-error").hidden = true;
  $("cust-name").focus();
}
function closeDesk() {
  if ($("desk")) $("desk").hidden = true;
  if ($("shade")) $("shade").hidden = true;
}

function toast(text) {
  const node = $("toast");
  if (!node) return;
  node.hidden = false;
  node.textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.hidden = true; }, 3200);
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("px-theme", theme);
  const button = $("theme-toggle");
  if (!button) return;
  const sun = theme === "sun";
  button.setAttribute("aria-pressed", sun ? "true" : "false");
  button.textContent = sun ? "Night mode" : "Sun mode";
}

async function placeOrder(form) {
  const data = new FormData(form);
  $("desk-submit").disabled = true;
  $("desk-error").hidden = true;
  try {
    const result = await post("api/order", {
      customer: {
        name: data.get("name"),
        phone: data.get("phone"),
        email: data.get("email"),
        zip: data.get("zip"),
        notes: data.get("notes")
      },
      cart: state.lines
    });
    syncLines({ lines: [], subtotal: 0, ship: { note: "Nothing on the order yet.", remaining: 1000, threshold: 1000, free: false }, summary: "The order is empty." });
    const order = result.order;
    form.replaceChildren();
    const box = document.createElement("div");
    box.className = "confirm";
    const kicker = document.createElement("p");
    kicker.className = "kicker";
    kicker.textContent = "Request saved";
    const title = document.createElement("h3");
    title.textContent = order.id;
    const copy = document.createElement("p");
    copy.textContent = `${order.summary} Nothing was charged. Call ${order.phone} and give them this number. A copy is in the orders folder on this computer.`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-solid";
    button.textContent = "Close";
    button.addEventListener("click", () => location.reload());
    box.append(kicker, title, copy, button);
    form.appendChild(box);
  } catch (error) {
    const node = $("desk-error");
    node.hidden = false;
    node.textContent = error.message;
  } finally {
    const submit = $("desk-submit");
    if (submit) submit.disabled = false;
  }
}

function greet() {
  if (!$("oxi-log")) return;
  const text = "I'm Oxi. Tell me the surface and whether you mix on the truck. I'll put the right product on the order. You approve it before anything is saved.";
  state.messages.push({ role: "assistant", content: text });
  addMessage("assistant", text);
  renderChips();
  const pending = sessionStorage.getItem("px-prompt");
  if (pending) {
    sessionStorage.removeItem("px-prompt");
    send(pending);
  }
}

function bootOffline(message) {
  const banner = document.querySelector(".hero-note");
  if (banner) {
    banner.hidden = false;
    banner.textContent = message;
  }
  setStatus("catalog");
  const status = $("oxi-status");
  if (status) status.textContent = "Server off";
  if ($("drawer-body")) renderCart();
}

document.addEventListener("click", (event) => {
  const add = event.target.closest("[data-add]");
  const prompt = event.target.closest("[data-prompt]");
  if (add) {
    const sku = add.getAttribute("data-add");
    const qtyAdd = Number(add.getAttribute("data-qty") || "1");
    const current = state.lines.find((line) => line.sku === sku);
    changeQty(sku, (current ? current.qty : 0) + (qtyAdd > 0 ? qtyAdd : 1)).then((ok) => { if (ok) toast("Added to the order."); });
  }
  if (prompt) {
    const text = prompt.getAttribute("data-prompt");
    if ($("oxi")) {
      $("oxi").scrollIntoView({ behavior: "smooth", block: "center" });
      send(text);
    } else {
      sessionStorage.setItem("px-prompt", text);
      location.href = "index.html#oxi";
    }
  }
});

function bind(id, event, fn) {
  const node = $(id);
  if (node) node.addEventListener(event, fn);
}

bind("oxi-form", "submit", (event) => {
  event.preventDefault();
  send($("oxi-input").value);
});
bind("open-cart", "click", openDrawer);
bind("dock-cart", "click", openDrawer);
bind("close-cart", "click", closeDrawer);
bind("shade", "click", () => { closeDrawer(); closeDesk(); });
bind("to-desk", "click", openDesk);
bind("close-desk", "click", closeDesk);
bind("ask-oxi", "click", () => {
  closeDrawer();
  if (!$("oxi")) {
    location.href = "index.html#oxi";
    return;
  }
  $("oxi").scrollIntoView({ behavior: "smooth", block: "center" });
  $("oxi-input").focus();
});
bind("dock-oxi", "click", () => {
  if (!$("oxi")) {
    location.href = "index.html#oxi";
    return;
  }
  $("oxi").scrollIntoView({ behavior: "smooth", block: "center" });
  $("oxi-input").focus();
});
bind("theme-toggle", "click", () => {
  setTheme(document.documentElement.dataset.theme === "sun" ? "night" : "sun");
});
bind("mixer", "input", refreshMix);
bind("add-kits", "click", async () => {
  if (!state.mix) return;
  try {
    const existing = state.lines.find((line) => line.sku === "kit");
    const lines = state.lines.filter((line) => line.sku !== "kit");
    lines.push({ sku: "kit", qty: (existing ? existing.qty : 0) + state.mix.kits_to_order });
    syncLines(await post("api/cart", { lines }));
    toast(`Added ${state.mix.kits_to_order} kit${state.mix.kits_to_order === 1 ? "" : "s"}.`);
    openDrawer();
  } catch (error) {
    toast(error.message);
  }
});
bind("desk-form", "submit", (event) => {
  event.preventDefault();
  placeOrder(event.currentTarget);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeDrawer();
    closeDesk();
  }
});

function watchDock() {
  if (!("IntersectionObserver" in window)) return;
  const dock = $("dock");
  if (!dock) return;
  const visible = new Set();
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    });
    dock.classList.toggle("dock-off", visible.size > 0);
  }, { threshold: 0.01 });
  [$("oxi"), $("watch")].filter(Boolean).forEach((node) => watcher.observe(node));
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const storedTheme = params.get("theme") || localStorage.getItem("px-theme") || "night";
  setTheme(storedTheme === "sun" ? "sun" : "night");
  watchDock();
  greet();
  try {
    const health = await fetch("api/health").then((response) => {
      if (!response.ok) throw new Error("offline");
      return response.json();
    });
    setStatus(health.agent);
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem("px-lines") || "[]"); } catch (error) { saved = []; }
    syncLines(await post("api/cart", { lines: Array.isArray(saved) ? saved : [] }));
    if (params.get("open") === "cart") openDrawer();
    await refreshMix();
    const demo = params.get("demo");
    if (demo === "kits") send("Put 3 concentrate kits on the order.");
    if (demo === "home") send("Homeowner. Patio and siding. I don't want to mix anything.");
  } catch (error) {
    bootOffline("The ordering desk is off. From this folder run: py -3 server.py");
  }
}

const noteSlides = [
  ["media/note/slide-01.jpg", "Title. Super Boosted cleaner is on, and the site now reports. Client note, 25 November 2026."],
  ["media/note/slide-02.jpg", "Setup. The Performance Max campaign, the site tag, and five Ads conversion actions are connected."],
  ["media/note/slide-03.jpg", "Campaign. Super Boosted cleaner is enabled, Eligible (Limited), at $3 a day. That day's screen shows no impressions."],
  ["media/note/slide-04.jpg", "Site code. The live pages send the lead form, giveaway, phone tap, email tap, add to cart, and checkout."],
  ["media/note/slide-05.jpg", "Status. The tag, site events, and Ads actions are in place. A recorded conversion and the Shopify purchase are still open."],
  ["media/note/slide-06.jpg", "Application. Five new primary conversion actions, plus the older page-visit Add to cart row."],
  ["media/note/slide-07.jpg", "Notes. The campaign stays limited until a conversion is recorded. The budget is still $3 a day."],
  ["media/note/slide-08.jpg", "Next list. Search for conventional pressure washing within 40 miles of Fort Myers, Venice, Cape Coral, Bradenton, and Naples."],
  ["media/note/slide-09.jpg", "One edit. Later runs change the trade and leave the map. Soft wash, roof cleaning, paver sealing, hood cleaning, boat detailing."],
  ["media/note/slide-10.jpg", "The run. Set the trade, search each center, geocode the address, and write the new rows."]
];

const reels = {
  note: {
    kind: "note",
    detail: "Super Boosted cleaner is on, and the site now reports. The 25 November client note, ten slides."
  },
  street: {
    kind: "video",
    src: "peroxcity-street.mp4",
    poster: "media/posters/street.jpg",
    detail: "Oxygen moving across a wet city sidewalk. Twenty-six seconds."
  },
  truck: {
    kind: "video",
    src: "peroxcom1-spraytertruck.mp4",
    poster: "media/posters/truck.jpg",
    detail: "The jug on the tailgate, a no-rinse comparison, then the drum and the tote. One minute and eight seconds."
  },
  pour: {
    kind: "video",
    src: "midpour-blonde-1080-spanish-check-languageV1.mp4",
    poster: "media/posters/pour.jpg",
    detail: "The Midpour measure pour. This cut is the Spanish-language check. Three minutes and seven seconds."
  }
};

function mountHolder() {
  const root = $("holder");
  if (!root) return;
  const video = $("holder-video");
  const note = $("holder-note");
  const img = $("note-img");
  let noteIndex = 0;
  let noteTimer = 0;
  let current = "";

  function stopNote() {
    window.clearInterval(noteTimer);
    noteTimer = 0;
    const play = $("note-play");
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
  }

  function showNote(index) {
    noteIndex = (index + noteSlides.length) % noteSlides.length;
    img.src = noteSlides[noteIndex][0];
    img.alt = noteSlides[noteIndex][1];
    $("note-count").textContent = (noteIndex + 1) + " / " + noteSlides.length;
  }

  function playNote() {
    stopNote();
    const play = $("note-play");
    play.textContent = "Pause";
    play.setAttribute("aria-pressed", "true");
    noteTimer = window.setInterval(() => {
      if (noteIndex >= noteSlides.length - 1) stopNote();
      else showNote(noteIndex + 1);
    }, 4500);
  }

  function selectReel(id) {
    const reel = reels[id];
    if (!reel) return;
    stopNote();
    root.querySelectorAll(".holder-pick").forEach((button) => {
      button.setAttribute("aria-selected", button.dataset.reel === id ? "true" : "false");
    });
    $("holder-detail").textContent = reel.detail;
    if (reel.kind === "note") {
      video.pause();
      video.hidden = true;
      note.hidden = false;
      showNote(noteIndex);
      return;
    }
    note.hidden = true;
    video.hidden = false;
    video.poster = reel.poster;
    video.setAttribute("aria-label", reel.detail);
    if (current !== id) {
      video.preload = "metadata";
      video.src = reel.src;
    }
    current = id;
  }

  root.querySelectorAll(".holder-pick").forEach((button) => {
    button.addEventListener("click", () => selectReel(button.dataset.reel));
  });
  $("note-prev").addEventListener("click", () => showNote(noteIndex - 1));
  $("note-next").addEventListener("click", () => showNote(noteIndex + 1));
  $("note-play").addEventListener("click", () => {
    if (noteTimer) stopNote();
    else playNote();
  });
  root.addEventListener("keydown", (event) => {
    if (note.hidden) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      showNote(noteIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      showNote(noteIndex - 1);
    }
  });

  const params = new URLSearchParams(location.search);
  const asked = params.get("reel");
  selectReel(reels[asked] ? asked : "note");
  if (!asked || asked === "note") {
    const slide = Number(params.get("slide"));
    if (slide >= 1 && slide <= noteSlides.length) showNote(slide - 1);
  }
}

mountHolder();
boot();
