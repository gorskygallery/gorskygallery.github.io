let allItems = [];
let currentItems = [];
let renderedCount = 0;
const PAGE_SIZE = 48;

let currentIndex = -1;
let zoom = 1;
let panX = 0;
let panY = 0;
let isDragging = false;
let startX = 0;
let startY = 0;

const galleryEl = document.getElementById("gallery");
const countEl = document.getElementById("count");
const searchEl = document.getElementById("search");
const modalEl = document.getElementById("modal");
const viewerWrap = document.getElementById("viewer-wrap");
const modalImg = document.getElementById("modal-img");
const zoomLevelEl = document.getElementById("zoom-level");
const modalTitle = document.getElementById("modal-title");
const modalDate = document.getElementById("modal-date");
const modalLocation = document.getElementById("modal-location");
const modalId = document.getElementById("modal-id");
const modalDesc = document.getElementById("modal-desc");
const modalTags = document.getElementById("modal-tags");
const modalLink = document.getElementById("modal-link");
const modalDownload = document.getElementById("modal-download");
const modalDownloadBtn = document.getElementById("modal-download-btn");

function pluralWorks(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} работа`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} работы`;
  return `${n} работ`;
}

function appendNextBatch() {
  if (renderedCount >= currentItems.length) return;
  const frag = document.createDocumentFragment();
  const end = Math.min(renderedCount + PAGE_SIZE, currentItems.length);
  for (let idx = renderedCount; idx < end; idx++) {
    const item = currentItems[idx];
    const card = document.createElement("article");
    card.className = "card";
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="card-thumb">
        <img src="${item.restored_file}" alt="${escapeHtml(item.title)}" loading="lazy" />
      </div>
      <div class="card-caption">
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
        <div class="card-meta">${escapeHtml(item.location)} · ${escapeHtml(item.date)}</div>
      </div>
    `;
    card.addEventListener("click", () => openModal(idx));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(idx);
      }
    });
    frag.appendChild(card);
  }
  galleryEl.appendChild(frag);
  renderedCount = end;
}

function render(items) {
  currentItems = items;
  renderedCount = 0;
  galleryEl.innerHTML = "";
  countEl.textContent = pluralWorks(items.length);
  appendNextBatch();
}

window.addEventListener("scroll", () => {
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 600) {
    appendNextBatch();
  }
});

function applyTransform() {
  modalImg.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  zoomLevelEl.textContent = `${Math.round(zoom * 100)}%`;
}

function resetZoom() {
  zoom = 1;
  panX = 0;
  panY = 0;
  applyTransform();
}

function openModal(idx) {
  currentIndex = idx;
  const item = currentItems[idx];
  if (!item) return;
  resetZoom();
  modalImg.src = item.restored_file;
  modalImg.alt = item.title;
  modalTitle.textContent = item.title;
  modalDate.textContent = item.date;
  modalLocation.textContent = item.location;
  modalId.textContent = item.id;
  modalDesc.textContent = item.description;
  modalTags.innerHTML = "";
  for (const tag of item.tags || []) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tag-btn";
    btn.textContent = tag;
    btn.addEventListener("click", () => {
      closeModal();
      searchEl.value = tag;
      searchEl.dispatchEvent(new Event("input"));
    });
    modalTags.appendChild(btn);
  }
  modalLink.href = item.url || "https://www.loc.gov/collections/prokudin-gorskii/";
  modalDownload.href = item.restored_file;
  modalDownload.download = `${item.id}.jpg`;
  modalDownloadBtn.href = item.restored_file;
  modalDownloadBtn.download = `${item.id}.jpg`;
  modalEl.hidden = false;
}

function closeModal() {
  modalEl.hidden = true;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("zoom-in").addEventListener("click", () => {
  zoom = Math.min(4, zoom + 0.5);
  applyTransform();
});
document.getElementById("zoom-out").addEventListener("click", () => {
  zoom = Math.max(1, zoom - 0.5);
  if (zoom === 1) { panX = 0; panY = 0; }
  applyTransform();
});
document.getElementById("zoom-reset").addEventListener("click", resetZoom);
document.getElementById("nav-prev").addEventListener("click", () => {
  if (currentItems.length) openModal((currentIndex - 1 + currentItems.length) % currentItems.length);
});
document.getElementById("nav-next").addEventListener("click", () => {
  if (currentItems.length) openModal((currentIndex + 1) % currentItems.length);
});

viewerWrap.addEventListener("wheel", (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.25 : -0.25;
  zoom = Math.min(4, Math.max(1, zoom + delta));
  if (zoom === 1) { panX = 0; panY = 0; }
  applyTransform();
}, { passive: false });

modalImg.addEventListener("mousedown", (e) => {
  if (zoom <= 1) return;
  isDragging = true;
  startX = e.clientX - panX;
  startY = e.clientY - panY;
  modalImg.classList.add("dragging");
});
window.addEventListener("mousemove", (e) => {
  if (!isDragging) return;
  panX = e.clientX - startX;
  panY = e.clientY - startY;
  applyTransform();
});
window.addEventListener("mouseup", () => {
  isDragging = false;
  modalImg.classList.remove("dragging");
});

document.addEventListener("keydown", (e) => {
  if (modalEl.hidden) return;
  if (e.key === "Escape") closeModal();
  if (e.key === "ArrowLeft") openModal((currentIndex - 1 + currentItems.length) % currentItems.length);
  if (e.key === "ArrowRight") openModal((currentIndex + 1) % currentItems.length);
});

let searchTimer = null;
searchEl.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const q = searchEl.value.trim().toLowerCase();
    if (!q) return render(allItems);
    render(
      allItems.filter(
        (it) =>
          (it.title || "").toLowerCase().includes(q) ||
          (it.location || "").toLowerCase().includes(q) ||
          (it.date || "").toLowerCase().includes(q) ||
          (it.description || "").toLowerCase().includes(q) ||
          (it.tags || []).some((t) => t.toLowerCase().includes(q))
      )
    );
  }, 150);
});

fetch("metadata.json")
  .then((r) => r.json())
  .then((data) => {
    allItems = data;
    render(allItems);
  })
  .catch(() => {
    galleryEl.innerHTML = "<p>Не удалось загрузить metadata.json.</p>";
  });
