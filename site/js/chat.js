const $ = (id) => document.getElementById(id);

const state = {
  messages: [],
  lines: [],
  busy: false,
  suggestions: ["Mossy roof", "Restaurant hood", "Patio, no mixing", "Put 3 concentrate kits on the order."]
};

try {
  const saved = JSON.parse(localStorage.getItem("px-lines") || "[]");
  if (Array.isArray(saved)) state.lines = saved;
} catch (error) {
  state.lines = [];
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

function money(value) {
  if (value === null || value === undefined) return "Quote";
  return "$" + Number(value).toLocaleString("en-US");
}

function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = "msg msg-" + role;
  const p = document.createElement("p");
  p.textContent = text;
  row.appendChild(p);
  $("log").appendChild(row);
  $("log").scrollTop = $("log").scrollHeight;
}

function renderChips() {
  const box = $("chips");
  box.replaceChildren();
  state.suggestions.slice(0, 4).forEach((label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => send(label));
    box.appendChild(button);
  });
}

function renderReview(cart) {
  const node = $("review");
  const count = (cart.lines || []).reduce((sum, line) => sum + line.qty, 0);
  if (!count) {
    node.hidden = true;
    return;
  }
  node.hidden = false;
  const link = node.querySelector("a");
  const total = cart.subtotal ? money(cart.subtotal) : "Quote";
  link.textContent = "Review the order · " + total;
}

async function send(text) {
  const message = (text || "").trim();
  if (!message || state.busy) return;
  $("oxi-input").value = "";
  state.messages.push({ role: "user", content: message });
  addMessage("user", message);
  state.suggestions = [];
  renderChips();
  state.busy = true;
  $("form").querySelector("button").disabled = true;
  try {
    const result = await post("api/agent", { messages: state.messages, cart: state.lines });
    state.messages.push({ role: "assistant", content: result.message });
    state.suggestions = result.suggestions || [];
    state.lines = (result.cart.lines || []).map((line) => ({ sku: line.sku, qty: line.qty }));
    localStorage.setItem("px-lines", JSON.stringify(state.lines));
    addMessage("assistant", result.message);
    renderReview(result.cart);
  } catch (error) {
    addMessage("assistant", error.message);
  } finally {
    state.busy = false;
    $("form").querySelector("button").disabled = false;
    renderChips();
  }
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  send($("oxi-input").value);
});

addMessage("assistant", "I'm Oxi. Tell me the surface and whether you mix on the truck. I'll put the right product on the order. You approve it before anything is saved.");
state.messages.push({ role: "assistant", content: "I'm Oxi. Tell me the surface and whether you mix on the truck. I'll put the right product on the order. You approve it before anything is saved." });
renderChips();
if (state.lines.length) {
  post("api/cart", { lines: state.lines }).then(renderReview).catch(() => {});
}
