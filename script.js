const NOTES_KEY = 'noted_notes';
const THEME_KEY = 'noted_theme';
const NOTES_PER_PAGE = 5;

let state = {
  notes: [],
  filtered: [],
  page: 1,
  category: 'all',
  sort: 'newest',
  search: '',
  editingId: null,
};

const $ = id => document.getElementById(id);

const dom = {
  grid: $('notesGrid'),
  empty: $('emptyState'),
  pagination: $('pagination'),
  prevBtn: $('prevBtn'),
  nextBtn: $('nextBtn'),
  pageDots: $('pageDots'),
  pageIndicator: $('pageIndicator'),
  notesHeading: $('notesHeading'),
  totalCount: $('totalCount'),
  fabAdd: $('fabAdd'),
  searchInput: $('searchInput'),
  searchClear: $('searchClear'),
  darkToggle: $('darkModeToggle'),
  sortSelect: $('sortSelect'),
  categoryFilter: $('categoryFilter'),
  overlay: $('modalOverlay'),
  modalTitle: $('modalTitle'),
  noteTitle: $('noteTitle'),
  noteContent: $('noteContent'),
  noteCategory: $('noteCategory'),
  charCount: $('charCount'),
  modalSave: $('modalSave'),
  modalCancel: $('modalCancel'),
  modalClose: $('modalClose'),
};

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY)) || [];
  } catch {
    return [];
  }
}

function saveNotes() {
  localStorage.setItem(NOTES_KEY, JSON.stringify(state.notes));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function formatDate(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return `${diffD}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function applyFiltersAndSort() {
  let result = [...state.notes];

  if (state.category !== 'all') {
    result = result.filter(n => n.category === state.category);
  }

  if (state.search.trim()) {
    const q = state.search.toLowerCase();
    result = result.filter(n =>
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }

  result.sort((a, b) => {
    if (a.pinned !== b.pinned) return b.pinned ? 1 : -1;
    if (state.sort === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
    if (state.sort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
    if (state.sort === 'alpha') return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
    return 0;
  });

  state.filtered = result;
}

function buildNoteCard(note) {
  const card = document.createElement('article');
  card.className = 'note-card' + (note.pinned ? ' pinned' : '');
  card.dataset.id = note.id;
  card.dataset.cat = note.category;

  const titleHtml = note.title
    ? `<span class="note-title">${escHtml(note.title)}</span>`
    : `<span class="note-title untitled">Untitled</span>`;

  const pinLabel = note.pinned ? `<span class="pin-indicator">📌 Pinned</span>` : '';

  card.innerHTML = `
    <div class="note-card-top">
      ${titleHtml}
      <div class="note-actions">
        <button class="note-action-btn pin-btn ${note.pinned ? 'active' : ''}" data-action="pin" title="${note.pinned ? 'Unpin' : 'Pin'}">📌</button>
        <button class="note-action-btn edit-btn" data-action="edit" title="Edit">✏️</button>
        <button class="note-action-btn delete-btn" data-action="delete" title="Delete">🗑</button>
      </div>
    </div>
    ${pinLabel}
    <p class="note-content">${escHtml(note.content)}</p>
    <div class="note-footer">
      <span class="note-cat-badge" data-cat="${note.category}">${note.category}</span>
      <span class="note-date">${formatDate(note.createdAt)}</span>
    </div>
  `;

  return card;
}

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showSkeletons() {
  dom.grid.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const card = document.createElement('article');
    card.className = 'note-card skeleton-card';
    card.innerHTML = `
      <div class="skeleton skel-title"></div>
      <div class="skeleton skel-line"></div>
      <div class="skeleton skel-line"></div>
      <div class="skeleton skel-line short"></div>
      <div class="skeleton skel-footer"></div>
    `;
    dom.grid.appendChild(card);
  }
}

function render() {
  applyFiltersAndSort();
  const total = state.filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / NOTES_PER_PAGE));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * NOTES_PER_PAGE;
  const pageNotes = state.filtered.slice(start, start + NOTES_PER_PAGE);

  showSkeletons();

  setTimeout(() => {
    dom.grid.innerHTML = '';

    if (total === 0) {
      dom.empty.classList.add('visible');
      dom.pagination.style.display = 'none';
      dom.pageIndicator.textContent = '';
    } else {
      dom.empty.classList.remove('visible');
      dom.pagination.style.display = totalPages > 1 ? 'flex' : 'none';
      dom.pageIndicator.textContent = totalPages > 1 ? `Page ${state.page} of ${totalPages}` : '';

      pageNotes.forEach((note, i) => {
        const card = buildNoteCard(note);
        card.style.animationDelay = `${i * 0.04}s`;
        dom.grid.appendChild(card);
      });
    }

    renderPagination(totalPages);
    updateStats();
  }, 200);
}

function renderPagination(totalPages) {
  dom.prevBtn.disabled = state.page <= 1;
  dom.nextBtn.disabled = state.page >= totalPages;
  dom.pageDots.innerHTML = '';

  if (totalPages <= 1) return;

  for (let i = 1; i <= totalPages; i++) {
    const dot = document.createElement('button');
    dot.className = 'page-dot' + (i === state.page ? ' active' : '');
    dot.setAttribute('aria-label', `Page ${i}`);
    dot.dataset.page = i;
    dom.pageDots.appendChild(dot);
  }
}

function updateStats() {
  dom.totalCount.textContent = state.notes.length;
  const catLabel = state.category === 'all'
    ? 'All Notes'
    : state.category.charAt(0).toUpperCase() + state.category.slice(1);
  dom.notesHeading.textContent = state.search ? `Search: "${state.search}"` : catLabel;
}

function openModal(note = null) {
  state.editingId = note ? note.id : null;
  dom.modalTitle.textContent = note ? 'Edit Note' : 'New Note';
  dom.noteTitle.value = note ? note.title : '';
  dom.noteContent.value = note ? note.content : '';
  dom.noteCategory.value = note ? note.category : 'personal';
  updateCharCounter();
  dom.overlay.classList.add('open');
  setTimeout(() => dom.noteContent.focus(), 250);
}

function closeModal() {
  dom.overlay.classList.remove('open');
  state.editingId = null;
}

function saveNote() {
  const title = dom.noteTitle.value.trim();
  const content = dom.noteContent.value.trim();
  const category = dom.noteCategory.value;

  if (!content) {
    dom.noteContent.focus();
    dom.noteContent.style.borderColor = '#ef4444';
    setTimeout(() => dom.noteContent.style.borderColor = '', 1500);
    return;
  }

  if (state.editingId) {
    const idx = state.notes.findIndex(n => n.id === state.editingId);
    if (idx !== -1) {
      state.notes[idx] = { ...state.notes[idx], title, content, category };
    }
  } else {
    state.notes.unshift({
      id: generateId(),
      title,
      content,
      category,
      pinned: false,
      createdAt: new Date().toISOString(),
    });
    state.page = 1;
  }

  saveNotes();
  closeModal();
  render();
}

function deleteNote(id) {
  state.notes = state.notes.filter(n => n.id !== id);
  saveNotes();
  const total = state.filtered.filter(n => n.id !== id).length;
  const totalPages = Math.max(1, Math.ceil(total / NOTES_PER_PAGE));
  if (state.page > totalPages) state.page = totalPages;
  render();
}

function togglePin(id) {
  const note = state.notes.find(n => n.id === id);
  if (note) {
    note.pinned = !note.pinned;
    saveNotes();
    render();
  }
}

function updateCharCounter() {
  const len = dom.noteContent.value.length;
  dom.charCount.textContent = len;
  dom.charCount.parentElement.classList.toggle('warning', len > 800 && len <= 950);
  dom.charCount.parentElement.classList.toggle('danger', len > 950);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
}

function bindEvents() {
  dom.fabAdd.addEventListener('click', () => openModal());
  dom.modalSave.addEventListener('click', saveNote);
  dom.modalCancel.addEventListener('click', closeModal);
  dom.modalClose.addEventListener('click', closeModal);

  dom.overlay.addEventListener('click', e => {
    if (e.target === dom.overlay) closeModal();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') saveNote();
  });

  dom.grid.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const card = btn.closest('.note-card');
    const id = card?.dataset.id;
    if (!id) return;

    const action = btn.dataset.action;
    if (action === 'delete') deleteNote(id);
    if (action === 'pin') togglePin(id);
    if (action === 'edit') {
      const note = state.notes.find(n => n.id === id);
      if (note) openModal(note);
    }
  });

  dom.searchInput.addEventListener('input', () => {
    state.search = dom.searchInput.value;
    state.page = 1;
    dom.searchClear.classList.toggle('visible', state.search.length > 0);
    render();
  });

  dom.searchClear.addEventListener('click', () => {
    dom.searchInput.value = '';
    state.search = '';
    state.page = 1;
    dom.searchClear.classList.remove('visible');
    render();
  });

  dom.darkToggle.addEventListener('click', toggleTheme);

  dom.sortSelect.addEventListener('change', () => {
    state.sort = dom.sortSelect.value;
    state.page = 1;
    render();
  });

  dom.categoryFilter.addEventListener('click', e => {
    const item = e.target.closest('.filter-item');
    if (!item) return;
    document.querySelectorAll('.filter-item').forEach(el => el.classList.remove('active'));
    item.classList.add('active');
    state.category = item.dataset.cat;
    state.page = 1;
    render();
  });

  dom.prevBtn.addEventListener('click', () => {
    if (state.page > 1) { state.page--; render(); }
  });

  dom.nextBtn.addEventListener('click', () => {
    const totalPages = Math.ceil(state.filtered.length / NOTES_PER_PAGE);
    if (state.page < totalPages) { state.page++; render(); }
  });

  dom.pageDots.addEventListener('click', e => {
    const dot = e.target.closest('.page-dot');
    if (!dot) return;
    state.page = parseInt(dot.dataset.page, 10);
    render();
  });

  dom.noteContent.addEventListener('input', updateCharCounter);
}

function init() {
  initTheme();
  state.notes = loadNotes();
  bindEvents();
  render();
}

init();
