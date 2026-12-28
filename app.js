let allItems = [];
let currentItems = [];
let renderedCount = 0;
const PAGE_SIZE = 48;

let currentIndex = -1;
let zoom = 1;
let panX = 0;
let panY = 0;
const pointers = new Map();
let swipeStart = null;
let pinch = null;

const galleryEl = document.getElementById("gallery");
const countEl = document.getElementById("count");
const searchEl = document.getElementById("search");
const emptyEl = document.getElementById("empty");
const layoutToggle = document.getElementById("layout-toggle");
const modalEl = document.getElementById("modal");
const viewerStage = modalEl.querySelector(".viewer-stage");
const viewerSidebar = modalEl.querySelector(".viewer-sidebar");
const viewerPosition = document.getElementById("viewer-position");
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
  const count = n.toLocaleString("ru-RU");
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} работа`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${count} работы`;
  return `${count} работ`;
}

layoutToggle.addEventListener("click", () => {
  const top = document.querySelector(".site-header").getBoundingClientRect().bottom;
  const anchor = [...galleryEl.children].find((card) => card.getBoundingClientRect().bottom > top);
  const large = galleryEl.classList.toggle("large");
  layoutToggle.setAttribute("aria-pressed", String(large));
  if (anchor && window.scrollY > 0) {
    window.scrollBy(0, anchor.getBoundingClientRect().top - top - 12);
  }
});

function appendNextBatch() {
  if (renderedCount >= currentItems.length) return;
  const frag = document.createDocumentFragment();
  const end = Math.min(renderedCount + PAGE_SIZE, currentItems.length);
  for (let idx = renderedCount; idx < end; idx++) {
    const item = currentItems[idx];
    const card = document.createElement("article");
    card.className = "card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-haspopup", "dialog");
    card.style.setProperty("--photo-ratio", `${item.width} / ${item.height}`);
    card.innerHTML = `
      <div class="card-thumb">
        <img src="${item.restored_file}" alt="" loading="lazy" />
      </div>
      <div class="card-caption">
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
        <div class="card-meta"><span class="card-location">${escapeHtml(item.location)} · </span>${escapeHtml(item.date)}</div>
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
  emptyEl.hidden = items.length > 0;
  appendNextBatch();
}

window.addEventListener("scroll", () => {
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 600) {
    appendNextBatch();
  }
});

function applyTransform() {
  const limitX = Math.max(0, (modalImg.offsetWidth * zoom - viewerWrap.clientWidth) / 2);
  const limitY = Math.max(0, (modalImg.offsetHeight * zoom - viewerWrap.clientHeight) / 2);
  panX = Math.max(-limitX, Math.min(limitX, panX));
  panY = Math.max(-limitY, Math.min(limitY, panY));
  viewerWrap.classList.toggle("zoomed", zoom > 1);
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
  const item = currentItems[idx];
  if (!item) return;
  currentIndex = idx;
  searchEl.blur();
  clearGesture();
  resetZoom();
  viewerPosition.textContent = `${idx + 1} из ${currentItems.length.toLocaleString("ru-RU")}`;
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
  if (!modalEl.open) modalEl.showModal();
  viewerStage.scrollTop = 0;
  viewerSidebar.scrollTop = 0;
}

function closeModal() {
  modalEl.close();
}

function stepPhoto(direction) {
  const length = currentItems.length;
  if (length) openModal((currentIndex + direction + length) % length);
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
document.getElementById("nav-prev").addEventListener("click", () => stepPhoto(-1));
document.getElementById("nav-next").addEventListener("click", () => stepPhoto(1));

viewerWrap.addEventListener("wheel", (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.25 : -0.25;
  zoom = Math.min(4, Math.max(1, zoom + delta));
  if (zoom === 1) { panX = 0; panY = 0; }
  applyTransform();
}, { passive: false });

function clearGesture() {
  pointers.clear();
  swipeStart = null;
  pinch = null;
  modalImg.classList.remove("dragging");
}

function pinchGeometry() {
  const [a, b] = pointers.values();
  const rect = viewerWrap.getBoundingClientRect();
  return {
    distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    x: (a.clientX + b.clientX - rect.left - rect.right) / 2,
    y: (a.clientY + b.clientY - rect.top - rect.bottom) / 2,
  };
}

viewerWrap.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || pointers.size >= 2) return;
  viewerWrap.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) {
    swipeStart = null;
    pinch = { ...pinchGeometry(), zoom, panX, panY };
  } else if (zoom === 1) {
    swipeStart = e;
  }
  modalImg.classList.add("dragging");
});

viewerWrap.addEventListener("pointermove", (e) => {
  const previous = pointers.get(e.pointerId);
  if (!previous) return;
  pointers.set(e.pointerId, e);
  if (pinch) {
    const now = pinchGeometry();
    zoom = Math.min(4, Math.max(1, pinch.zoom * now.distance / pinch.distance));
    // Keep the point between the fingers anchored as the image scales.
    panX = now.x - (pinch.x - pinch.panX) * zoom / pinch.zoom;
    panY = now.y - (pinch.y - pinch.panY) * zoom / pinch.zoom;
  } else if (zoom > 1) {
    panX += e.clientX - previous.clientX;
    panY += e.clientY - previous.clientY;
  } else {
    return;
  }
  applyTransform();
});

viewerWrap.addEventListener("pointerup", (e) => {
  if (!pointers.delete(e.pointerId)) return;
  pinch = null;
  if (pointers.size) return;
  const start = swipeStart;
  clearGesture();
  if (!start || zoom !== 1) return;
  const dx = e.clientX - start.clientX;
  const dy = e.clientY - start.clientY;
  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    stepPhoto(dx < 0 ? 1 : -1);
  }
});

viewerWrap.addEventListener("pointercancel", clearGesture);
modalEl.addEventListener("close", clearGesture);
window.addEventListener("resize", () => {
  if (modalEl.open) applyTransform();
});

document.addEventListener("keydown", (e) => {
  if (!modalEl.open) return;
  if (e.key === "ArrowLeft") stepPhoto(-1);
  if (e.key === "ArrowRight") stepPhoto(1);
});

let searchTimer = null;
document.getElementById("clear-search").addEventListener("click", () => {
  searchEl.value = "";
  searchEl.dispatchEvent(new Event("input"));
});
searchEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") searchEl.blur();
});
searchEl.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    window.scrollTo(0, 0);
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
    if (searchEl.value) searchEl.dispatchEvent(new Event("input"));
    else render(allItems);
  })
  .catch(() => {
    countEl.textContent = "";
    galleryEl.innerHTML = "<p>Не удалось загрузить metadata.json.</p>";
  });
