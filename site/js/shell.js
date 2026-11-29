(function () {
  const page = document.body.dataset.page || "";

  function item(href, label, id) {
    const on = id === page ? " is-on" : "";
    return `<a class="${on.trim()}" href="${href}">${label}</a>`;
  }

  const header = `
    <header class="mast">
      <div class="navwrap">
        <a class="logo" href="index.html"><img src="media/look/logo.png" alt="PeroXcity"></a>
        <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="nav">Menu</button>
        <nav class="nav" id="nav" aria-label="Primary">
          ${item("shop.html", "PeroXcity", "shop")}
          <details class="drop">
            <summary>Products</summary>
            <div class="menu">
              <p>PRODUCTS</p>
              <a href="shop.html">Shop All</a>
              <a href="shop.html#roofs">Roofs &amp; Siding</a>
              <a href="shop.html#concrete">Concrete</a>
              <a href="shop.html#pavers">Paver &amp; Stone</a>
              <a href="shop.html#wood">Wood &amp; Decks</a>
              <a href="shop.html#kitchens">Kitchens &amp; Grease</a>
              <a href="shop.html#boats">Boats, RVs &amp; Docks</a>
              <a href="shop.html#bulk">Drums &amp; Totes</a>
              <a href="quiz.html">Take Product Quiz</a>
            </div>
          </details>
          <details class="drop">
            <summary>Resources</summary>
            <div class="menu">
              <p>RESOURCES</p>
              <a href="data.html">Data Sheets</a>
              <a href="articles.html">Helpful Articles</a>
              <a href="faq.html">FAQ</a>
              <a href="quiz.html">Take Product Quiz</a>
              <a href="guide.html">Mixing &amp; Safety</a>
              <a href="app.html">Mix App</a>
            </div>
          </details>
          ${item("about.html", "About Us", "about")}
          ${item("contact.html", "Contact Us", "contact")}
          <button type="button" class="cart-link" id="open-cart" aria-label="Order, 0 items, $0">Cart <strong id="cart-pill">$0</strong></button>
          <button type="button" class="icon-link" id="open-search" aria-label="Search">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>
          </button>
        </nav>
      </div>
      <div class="searchbar" id="searchbar" hidden>
        <form action="shop.html" method="get">
          <input name="q" type="search" placeholder="SEARCH HERE" required>
          <button class="btn" type="submit">Go</button>
        </form>
      </div>
    </header>`;

  const footer = `
    <footer class="foot">
      <div class="foot-grid">
        <div>
          <img src="media/look/logo.png" alt="">
          <a href="shop.html">Shop All</a>
          <p><a href="tel:18882536962">1-888-253-6962</a></p>
          <p>Fort Myers, Florida</p>
          <p class="fine">A Sealer Life product. This preview does not charge a card.</p>
        </div>
        <div>
          <a href="about.html">About Us</a>
          <a href="contact.html">Contact</a>
          <a href="index.html#oxi">Order with Oxi</a>
        </div>
        <div>
          <a href="faq.html">FAQs</a>
          <a href="articles.html">Blog &amp; Articles</a>
          <a href="data.html">Data Sheets</a>
        </div>
        <div>
          <a href="warranty.html">Warranty &amp; Returns</a>
          <a href="privacy.html">Privacy Policy</a>
          <a href="client.html">Watch the film</a>
        </div>
      </div>
      <p class="legal">COPYRIGHT 2026 © SEALER LIFE. LOCAL PREVIEW.</p>
    </footer>
    <button type="button" class="to-top" id="to-top" aria-label="Back to top">↑</button>
    <div class="shade" id="shade" hidden></div>
    <aside class="drawer" id="drawer" hidden aria-labelledby="drawer-title">
      <div class="drawer-head">
        <h2 id="drawer-title">Your order</h2>
        <button type="button" class="icon-btn" id="close-cart">Close</button>
      </div>
      <div id="drawer-body"><p class="empty">Nothing here yet.</p></div>
      <div class="drawer-foot">
        <button type="button" class="btn btn-ghost" id="ask-oxi">Adjust with Oxi</button>
        <button type="button" class="btn" id="to-desk">Place this request</button>
      </div>
    </aside>
    <div class="desk" id="desk" hidden role="dialog" aria-modal="true" aria-labelledby="desk-title">
      <form id="desk-form">
        <div class="drawer-head">
          <h2 id="desk-title">Order desk</h2>
          <button type="button" class="icon-btn" id="close-desk">Close</button>
        </div>
        <p class="fine" id="desk-lead">This saves a request on this computer. It does not charge a card. Sealer Life confirms on 1-888-253-6962.</p>
        <div id="desk-summary"></div>
        <label class="field" for="cust-name">Name</label>
        <input id="cust-name" name="name" autocomplete="name" required>
        <label class="field" for="cust-phone">Phone</label>
        <input id="cust-phone" name="phone" type="tel" autocomplete="tel" required>
        <label class="field" for="cust-email">Email, if you want a copy</label>
        <input id="cust-email" name="email" type="email" autocomplete="email">
        <label class="field" for="cust-zip">Ship-to ZIP</label>
        <input id="cust-zip" name="zip" inputmode="numeric" autocomplete="postal-code" required>
        <label class="field" for="cust-notes">Notes for the desk</label>
        <textarea id="cust-notes" name="notes" rows="3"></textarea>
        <p class="form-error" id="desk-error" hidden></p>
        <button type="submit" class="btn btn-wide" id="desk-submit">Save the request</button>
      </form>
    </div>
    <div class="toast" id="toast" hidden role="status"></div>`;

  const top = document.getElementById("mount-nav");
  const bottom = document.getElementById("mount-foot");
  if (top) top.innerHTML = header;
  if (bottom) bottom.innerHTML = footer;

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  const searchButton = document.getElementById("open-search");
  const searchBar = document.getElementById("searchbar");
  if (searchButton && searchBar) {
    searchButton.addEventListener("click", () => {
      searchBar.hidden = !searchBar.hidden;
      if (!searchBar.hidden) searchBar.querySelector("input").focus();
    });
  }
  const toTop = document.getElementById("to-top");
  if (toTop) toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  document.querySelectorAll("[data-stories]").forEach((root) => {
    const track = root.querySelector(".story-track");
    const cards = [...track.children];
    let index = 0;
    function step(dir) {
      const visible = window.matchMedia("(max-width: 991px)").matches ? 1 : 3;
      const max = Math.max(0, cards.length - visible);
      index = Math.max(0, Math.min(max, index + dir));
      track.style.transform = `translateX(-${index * (100 / visible)}%)`;
    }
    root.querySelector("[data-prev]").addEventListener("click", () => step(-1));
    root.querySelector("[data-next]").addEventListener("click", () => step(1));
  });

  const shop = document.querySelector("[data-shop]");
  if (shop) {
    const cards = [...shop.querySelectorAll(".product")];
    const buttons = [...document.querySelectorAll("[data-filter]")];
    const params = new URLSearchParams(location.search);
    let filter = (location.hash || "").replace("#", "") || "all";
    const query = (params.get("q") || "").trim().toLowerCase();
    function apply() {
      buttons.forEach((button) => button.classList.toggle("is-on", button.dataset.filter === filter));
      cards.forEach((card) => {
        const tags = card.dataset.tags || "";
        const text = card.innerText.toLowerCase();
        const tagOk = filter === "all" || tags.split(" ").includes(filter);
        const queryOk = !query || text.includes(query);
        card.hidden = !(tagOk && queryOk);
      });
    }
    buttons.forEach((button) => button.addEventListener("click", () => {
      filter = button.dataset.filter;
      history.replaceState(null, "", filter === "all" ? "shop.html" : "#" + filter);
      apply();
    }));
    apply();
  }

  const quiz = document.querySelector("[data-quiz]");
  if (quiz) {
    const steps = [...quiz.querySelectorAll("[data-step]")];
    const result = quiz.querySelector("[data-result]");
    const answers = {};
    function show(name) {
      steps.forEach((step) => { step.hidden = step.dataset.step !== name; });
    }
    quiz.addEventListener("click", (event) => {
      const choice = event.target.closest("[data-answer]");
      if (!choice) return;
      const step = choice.closest("[data-step]").dataset.step;
      answers[step] = choice.dataset.answer;
      if (step === "surface") show("mix");
      else if (step === "mix") show("size");
      else finish();
    });
    function finish() {
      steps.forEach((step) => { step.hidden = true; });
      const mix = answers.mix === "no";
      const big = answers.size === "crew";
      let sku = mix ? "rtu-gal" : "kit";
      let qty = "1";
      let title = mix ? "Ready-To-Use gallon" : "Concentrate kit";
      let copy = mix
        ? "Already activated at 7%. Pour it in a plastic sprayer. No Part B."
        : "One gallon of Part A at 35% plus 32 oz of Part B. Most jobs mix the whole kit at 1:4.";
      if (!mix && answers.size === "day") {
        qty = "3";
        title = "Three concentrate kits";
        copy = "A shipping box holds 3 kits, which is also the $79 price. Mix each kit at 1:4 for about 15 gallons.";
      }
      if (big) {
        sku = "quote-drum-7";
        title = "55-gallon drum";
        copy = "Ships at 7% with the accelerator packed separate. Freight is quoted for your location.";
      }
      if (answers.surface === "kitchens" && !mix && !big) {
        copy += " Grease wants the 1:2 mix.";
      }
      result.hidden = false;
      result.innerHTML = `<h2>${title}</h2><p>${copy}</p>`;
      const add = document.createElement("button");
      add.type = "button";
      add.className = "btn";
      add.dataset.add = sku;
      add.dataset.qty = qty;
      add.textContent = big ? "Request a quote" : "Add to the order";
      const again = document.createElement("button");
      again.type = "button";
      again.className = "btn btn-ghost";
      again.textContent = "Start over";
      again.addEventListener("click", () => {
        result.hidden = true;
        show("surface");
      });
      result.append(add, document.createTextNode(" "), again);
    }
    const reset = quiz.querySelector("[data-quiz-reset]");
    if (reset) reset.addEventListener("click", () => show("surface"));
  }

  document.querySelectorAll(".news form").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const note = form.querySelector(".form-note");
      if (note) note.textContent = "This preview does not send mail. Call 1-888-253-6962.";
      form.reset();
    });
  });
})();
