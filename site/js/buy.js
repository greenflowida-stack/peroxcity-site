const $ = (id) => document.getElementById(id);

let lines = [];
try {
  const saved = JSON.parse(localStorage.getItem("px-lines") || "[]");
  if (Array.isArray(saved)) lines = saved.filter((line) => line && line.sku && line.qty > 0);
} catch (error) {
  lines = [];
}
if (!lines.length || new URLSearchParams(location.search).get("kit") === "1") {
  lines = [{ sku: "kit", qty: 1 }];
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

function render(cart) {
  const box = $("lines");
  box.replaceChildren();
  cart.lines.forEach((line) => {
    const row = document.createElement("div");
    row.className = "line";
    const info = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = line.name;
    const small = document.createElement("small");
    small.textContent = line.quote ? "Freight quote" : money(line.unit_price) + " each · " + money(line.line_total);
    info.append(name, small);
    const stepper = document.createElement("div");
    stepper.className = "stepper";
    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", "Fewer " + line.name);
    minus.addEventListener("click", () => change(line.sku, line.qty - 1));
    const qty = document.createElement("span");
    qty.textContent = String(line.qty);
    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", "More " + line.name);
    plus.addEventListener("click", () => change(line.sku, line.qty + 1));
    stepper.append(minus, qty, plus);
    row.append(info, stepper);
    box.appendChild(row);
  });
  if (!cart.lines.length) {
    const empty = document.createElement("p");
    empty.textContent = "Nothing on the order.";
    box.appendChild(empty);
  }
  $("summary").textContent = cart.summary;
  $("submit").disabled = !cart.lines.length;
}

async function refresh() {
  const cart = await post("api/cart", { lines });
  lines = cart.lines.map((line) => ({ sku: line.sku, qty: line.qty }));
  localStorage.setItem("px-lines", JSON.stringify(lines));
  render(cart);
  return cart;
}

async function change(sku, qty) {
  lines = lines.filter((line) => line.sku !== sku);
  if (qty > 0) lines.push({ sku, qty });
  try {
    await refresh();
  } catch (error) {
    showError(error.message);
  }
}

function showError(text) {
  const node = $("error");
  node.hidden = !text;
  node.textContent = text || "";
}

$("order-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  $("submit").disabled = true;
  showError("");
  try {
    const result = await post("api/order", {
      customer: {
        name: data.get("name"),
        phone: data.get("phone"),
        zip: data.get("zip"),
        notes: data.get("notes")
      },
      cart: lines
    });
    localStorage.setItem("px-lines", "[]");
    const order = result.order;
    form.replaceChildren();
    $("lines").replaceChildren();
    $("summary").textContent = "";
    const box = document.createElement("div");
    box.className = "confirm";
    const title = document.createElement("h2");
    title.textContent = order.id;
    const copy = document.createElement("p");
    copy.className = "lede";
    copy.textContent = order.summary + " Nothing was charged. Call " + order.phone + " and give them this number.";
    const home = document.createElement("a");
    home.className = "btn btn-solid";
    home.href = "client.html";
    home.textContent = "Back to the film";
    box.append(title, copy, home);
    form.appendChild(box);
  } catch (error) {
    showError(error.message);
    $("submit").disabled = false;
  }
});

refresh().catch((error) => {
  showError(error.message || "The ordering desk is off. From the Peroxcity folder run: py -3 server.py");
});
