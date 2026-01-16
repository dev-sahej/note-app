// State
let currentNote = null;
let saveTimeout = null;
let currentMode = 'edit'; // 'edit' or 'preview'

// DOM Elements
const homeView = document.getElementById('home-view');
const editorView = document.getElementById('editor-view');
const notesList = document.getElementById('notes-list');
const emptyState = document.getElementById('empty-state');
const folderPath = document.getElementById('folder-path');
const titleInput = document.getElementById('title-input');
const contentEditor = document.getElementById('content-editor');
const previewContent = document.getElementById('preview-content');

// Buttons
const newNoteBtn = document.getElementById('new-note-btn');
const changeFolderBtn = document.getElementById('change-folder-btn');
const backBtn = document.getElementById('back-btn');
const deleteBtn = document.getElementById('delete-btn');
const editTab = document.getElementById('edit-tab');
const previewTab = document.getElementById('preview-tab');

// Window controls
const minBtn = document.getElementById('min-btn');
const maxBtn = document.getElementById('max-btn');
const closeBtn = document.getElementById('close-btn');

// Initialize
async function init() {
  const folder = await window.api.getNotesFolder();
  folderPath.textContent = folder;
  await loadNotesList();
  setupEventListeners();
}

// Event Listeners
function setupEventListeners() {
  newNoteBtn.addEventListener('click', createNewNote);
  changeFolderBtn.addEventListener('click', changeFolder);
  backBtn.addEventListener('click', goBack);
  deleteBtn.addEventListener('click', deleteCurrentNote);

  // Tab switching
  editTab.addEventListener('click', () => switchMode('edit'));
  previewTab.addEventListener('click', () => switchMode('preview'));

  titleInput.addEventListener('input', handleTitleChange);
  contentEditor.addEventListener('input', handleContentChange);

  // Auto-resize textarea
  contentEditor.addEventListener('input', autoResize);

  // Keyboard shortcuts
  document.addEventListener('keydown', handleKeyboard);

  // Window controls
  minBtn.addEventListener('click', () => window.api.windowMinimize());
  maxBtn.addEventListener('click', () => window.api.windowMaximize());
  closeBtn.addEventListener('click', () => window.api.windowClose());
}

function handleKeyboard(e) {
  // Cmd/Ctrl + N: New note
  if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
    e.preventDefault();
    createNewNote();
  }

  // Cmd/Ctrl + S: Force save (though auto-save is on)
  if ((e.metaKey || e.ctrlKey) && e.key === 's') {
    e.preventDefault();
    if (currentNote) {
      saveCurrentNote();
    }
  }

  // Cmd/Ctrl + E: Toggle edit/preview
  if ((e.metaKey || e.ctrlKey) && e.key === 'e') {
    e.preventDefault();
    if (!editorView.classList.contains('hidden')) {
      switchMode(currentMode === 'edit' ? 'preview' : 'edit');
    }
  }

  // Escape: Go back
  if (e.key === 'Escape' && !homeView.classList.contains('hidden')) {
    return;
  }
  if (e.key === 'Escape') {
    goBack();
  }
}

// Switch between edit and preview modes
function switchMode(mode) {
  currentMode = mode;

  if (mode === 'edit') {
    editTab.classList.add('active');
    previewTab.classList.remove('active');
    contentEditor.classList.remove('hidden');
    previewContent.classList.add('hidden');
    titleInput.readOnly = false;
  } else {
    editTab.classList.remove('active');
    previewTab.classList.add('active');
    contentEditor.classList.add('hidden');
    previewContent.classList.remove('hidden');
    titleInput.readOnly = true;

    // Render markdown
    renderMarkdown();
  }
}

// Render markdown preview
function renderMarkdown() {
  const content = contentEditor.value;

  // Configure marked options
  marked.setOptions({
    breaks: true,
    gfm: true
  });

  previewContent.innerHTML = marked.parse(content);
}

// Load notes list
async function loadNotesList() {
  const notes = await window.api.getNotesList();

  notesList.innerHTML = '';

  if (notes.length === 0) {
    notesList.classList.add('hidden');
    emptyState.classList.remove('hidden');
    return;
  }

  notesList.classList.remove('hidden');
  emptyState.classList.add('hidden');

  notes.forEach(note => {
    const noteEl = document.createElement('button');
    noteEl.className = 'note-item';
    noteEl.innerHTML = `
      <div class="note-title">${escapeHtml(note.title)}</div>
      <div class="note-preview">${escapeHtml(note.preview) || 'No content'}</div>
      <div class="note-date">${formatDate(note.modified)}</div>
    `;
    noteEl.addEventListener('click', () => openNote(note.filename));
    notesList.appendChild(noteEl);
  });
}

// Create new note
async function createNewNote() {
  const filename = await window.api.createNote();
  await openNote(filename);
}

// Open note
async function openNote(filename) {
  const content = await window.api.readNote(filename);
  if (content === null) return;

  currentNote = { filename, content };

  // Parse title and content
  const lines = content.split('\n');
  const title = lines[0]?.replace(/^#\s*/, '') || '';
  const body = lines.slice(1).join('\n').trim();

  titleInput.value = title;
  contentEditor.value = body;

  // Reset to edit mode
  switchMode('edit');

  showEditor();
  titleInput.focus();
  autoResize();
}

// Save current note
async function saveCurrentNote() {
  if (!currentNote) return;

  const title = titleInput.value.trim() || 'Untitled';
  const content = `# ${title}\n\n${contentEditor.value}`;

  await window.api.saveNote(currentNote.filename, content);

  // Rename file if title changed
  const expectedFilename = `${sanitizeFilename(title)}.md`;
  if (currentNote.filename !== expectedFilename) {
    const newFilename = await window.api.renameNote(currentNote.filename, title);
    currentNote.filename = newFilename;
  }

  currentNote.content = content;
}

// Handle title change
function handleTitleChange() {
  scheduleSave();
}

// Handle content change
function handleContentChange() {
  scheduleSave();
}

// Schedule save with debounce
function scheduleSave() {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  saveTimeout = setTimeout(saveCurrentNote, 500);
}

// Auto-resize textarea
function autoResize() {
  contentEditor.style.height = 'auto';
  contentEditor.style.height = Math.max(contentEditor.scrollHeight, 300) + 'px';
}

// Delete current note
async function deleteCurrentNote() {
  if (!currentNote) return;

  const confirmed = confirm('Delete this note? This cannot be undone.');
  if (!confirmed) return;

  await window.api.deleteNote(currentNote.filename);
  currentNote = null;
  goBack();
}

// Change folder
async function changeFolder() {
  const newFolder = await window.api.selectFolder();
  if (newFolder) {
    folderPath.textContent = newFolder;
    await loadNotesList();
  }
}

// Navigation
function showEditor() {
  homeView.classList.add('hidden');
  editorView.classList.remove('hidden');
}

function showHome() {
  editorView.classList.add('hidden');
  homeView.classList.remove('hidden');
}

async function goBack() {
  if (currentNote) {
    await saveCurrentNote();
  }
  currentNote = null;
  showHome();
  await loadNotesList();
}

// Utilities
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;

  // Less than a minute
  if (diff < 60000) {
    return 'Just now';
  }

  // Less than an hour
  if (diff < 3600000) {
    const mins = Math.floor(diff / 60000);
    return `${mins} minute${mins > 1 ? 's' : ''} ago`;
  }

  // Less than a day
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  }

  // Less than a week
  if (diff < 604800000) {
    const days = Math.floor(diff / 86400000);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }

  // Otherwise show date
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*]/g, '')
    .trim()
    .substring(0, 100) || 'untitled';
}

// Start app
init();
