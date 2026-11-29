const $ = (id) => document.getElementById(id);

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
  note: { kind: "note", detail: "Super Boosted cleaner is on, and the site now reports. The 25 November client note, ten slides." },
  street: { kind: "video", src: "peroxcity-street.mp4", poster: "media/posters/street.jpg", detail: "Oxygen moving across a wet city sidewalk. Twenty-six seconds." },
  truck: { kind: "video", src: "peroxcom1-spraytertruck.mp4", poster: "media/posters/truck.jpg", detail: "The jug on the tailgate, a no-rinse comparison, then the drum and the tote. One minute and eight seconds." },
  pour: { kind: "video", src: "midpour-blonde-1080-spanish-check-languageV1.mp4", poster: "media/posters/pour.jpg", detail: "The Midpour measure pour. This cut is the Spanish-language check. Three minutes and seven seconds." }
};

const root = $("holder");
const video = $("holder-video");
const note = $("holder-note");
const img = $("note-img");
let noteIndex = 0;
let noteTimer = 0;
let current = "";

function stopNote() {
  window.clearInterval(noteTimer);
  noteTimer = 0;
  $("note-play").textContent = "Play";
  $("note-play").setAttribute("aria-pressed", "false");
}

function showNote(index) {
  noteIndex = (index + noteSlides.length) % noteSlides.length;
  img.src = noteSlides[noteIndex][0];
  img.alt = noteSlides[noteIndex][1];
  $("note-count").textContent = (noteIndex + 1) + " / " + noteSlides.length;
}

function playNote() {
  stopNote();
  $("note-play").textContent = "Pause";
  $("note-play").setAttribute("aria-pressed", "true");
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
