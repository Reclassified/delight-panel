// --- Auth Check ---
let currentUser = null;

async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
    if (!res.ok) throw new Error();
    currentUser = await res.json();
    if (currentUser.role !== 'admin') {
      window.location.href = '/wall.html';
      return;
    }
    document.getElementById('displayName').textContent = currentUser.username;
  } catch {
    window.location.href = '/';
  }
}

// --- Logout ---
document.getElementById('logoutBtn').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
});

// --- State ---
let selectedType = 'note';
let selectedEmoji = '💖';
let uploadedPhotoUrl = null;
let allCards = [];

// --- Type Selector ---
document.querySelectorAll('.card-type-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.card-type-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedType = btn.dataset.type;

    document.getElementById('noteField').style.display = selectedType === 'note' ? '' : 'none';
    document.getElementById('photoField').style.display = selectedType === 'photo' ? '' : 'none';
    document.getElementById('animField').style.display = selectedType === 'animation' ? '' : 'none';
  });
});

// --- Emoji Picker ---
document.getElementById('emojiPicker').addEventListener('click', (e) => {
  const option = e.target.closest('.emoji-option');
  if (!option) return;
  document.querySelectorAll('.emoji-option').forEach(o => o.classList.remove('selected'));
  option.classList.add('selected');
  selectedEmoji = option.dataset.emoji;
});

// --- Photo Upload ---
const uploadArea = document.getElementById('uploadArea');
const photoInput = document.getElementById('photoInput');
const uploadPreview = document.getElementById('uploadPreview');

uploadArea.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', async () => {
  const file = photoInput.files[0];
  if (!file) return;

  // Show preview
  const reader = new FileReader();
  reader.onload = (e) => {
    uploadPreview.src = e.target.result;
    uploadPreview.style.display = 'block';
  };
  reader.readAsDataURL(file);

  // Upload
  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (res.ok) {
      uploadedPhotoUrl = data.url;
      uploadArea.querySelector('.upload-text').textContent = 'Photo uploaded!';
    } else {
      uploadArea.querySelector('.upload-text').textContent = data.error || 'Upload failed';
    }
  } catch {
    uploadArea.querySelector('.upload-text').textContent = 'Upload failed';
  }
});

// --- Add Card Form ---
document.getElementById('addCardForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  let content = '';
  if (selectedType === 'note') {
    content = document.getElementById('cardContent').value.trim();
    if (!content) return alert('Please write a message!');
  } else if (selectedType === 'photo') {
    if (!uploadedPhotoUrl) return alert('Please upload a photo first!');
    content = uploadedPhotoUrl;
  } else if (selectedType === 'animation') {
    content = document.getElementById('animContent').value.trim();
    if (!content) return alert('Please write animation text!');
  }

  const title = document.getElementById('cardTitle').value.trim() || 'Open me!';

  try {
    const res = await fetch('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: selectedType, title, content, emoji: selectedEmoji }),
    });

    if (res.ok) {
      // Reset form
      document.getElementById('cardContent').value = '';
      document.getElementById('animContent').value = '';
      document.getElementById('cardTitle').value = 'Open me!';
      uploadedPhotoUrl = null;
      uploadPreview.style.display = 'none';
      uploadArea.querySelector('.upload-text').textContent = 'Click to upload a photo';
      photoInput.value = '';

      await loadCards();
    }
  } catch {
    alert('Failed to create card');
  }
});

// --- Load & Render Cards ---
async function loadCards() {
  const container = document.getElementById('cardList');
  try {
    const res = await fetch('/api/cards');
    if (!res.ok) throw new Error();
    allCards = await res.json();

    // Update stats
    document.getElementById('statTotal').textContent = allCards.length;
    document.getElementById('statHidden').textContent = allCards.filter(c => !c.is_revealed).length;
    document.getElementById('statRevealed').textContent = allCards.filter(c => c.is_revealed).length;

    container.innerHTML = '';

    if (allCards.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">📝</div>
          <p>No cards yet. Create your first surprise above!</p>
        </div>
      `;
      return;
    }

    allCards.forEach(card => {
      const item = document.createElement('div');
      item.className = 'card-item';
      item.innerHTML = `
        <span class="card-emoji-preview">${card.emoji || '💖'}</span>
        <div class="card-info">
          <div class="card-name">${escapeHtml(card.title)}</div>
          <div class="card-meta">${card.type} &middot; ${formatDate(card.created_at)}</div>
        </div>
        <span class="card-status ${card.is_revealed ? 'revealed' : 'hidden'}">
          ${card.is_revealed ? 'Revealed' : 'Hidden'}
        </span>
        <div class="card-actions">
          ${card.is_revealed ? `<button class="btn btn-secondary btn-small unreveal-btn" data-id="${card.id}">Re-hide</button>` : ''}
          <button class="btn btn-secondary btn-small edit-btn" data-id="${card.id}">Edit</button>
          <button class="btn btn-danger btn-small delete-btn" data-id="${card.id}">Delete</button>
        </div>
      `;
      container.appendChild(item);
    });

    // Attach event listeners
    container.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', () => openEditModal(parseInt(btn.dataset.id)));
    });
    container.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => deleteCard(parseInt(btn.dataset.id)));
    });
    container.querySelectorAll('.unreveal-btn').forEach(btn => {
      btn.addEventListener('click', () => unrevealCard(parseInt(btn.dataset.id)));
    });
  } catch {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">😢</div>
        <p>Failed to load cards</p>
      </div>
    `;
  }
}

// --- Edit Modal ---
const editModal = document.getElementById('editModal');

function openEditModal(id) {
  const card = allCards.find(c => c.id === id);
  if (!card) return;

  document.getElementById('editCardId').value = card.id;
  document.getElementById('editTitle').value = card.title;
  document.getElementById('editEmoji').value = card.emoji;
  document.getElementById('editContent').value = card.content;
  editModal.classList.add('active');
}

document.getElementById('cancelEdit').addEventListener('click', () => {
  editModal.classList.remove('active');
});

editModal.addEventListener('click', (e) => {
  if (e.target === editModal) editModal.classList.remove('active');
});

document.getElementById('editCardForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editCardId').value;
  const title = document.getElementById('editTitle').value.trim();
  const emoji = document.getElementById('editEmoji').value.trim();
  const content = document.getElementById('editContent').value.trim();

  try {
    const res = await fetch(`/api/cards/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, emoji, content }),
    });

    if (res.ok) {
      editModal.classList.remove('active');
      await loadCards();
    }
  } catch {
    alert('Failed to update card');
  }
});

// --- Delete Card ---
async function deleteCard(id) {
  if (!confirm('Delete this surprise? This cannot be undone.')) return;

  try {
    const res = await fetch(`/api/cards/${id}`, { method: 'DELETE' });
    if (res.ok) await loadCards();
  } catch {
    alert('Failed to delete card');
  }
}

// --- Unreveal Card ---
async function unrevealCard(id) {
  try {
    const res = await fetch(`/api/cards/${id}/unreveal`, { method: 'POST' });
    if (res.ok) await loadCards();
  } catch {
    alert('Failed to re-hide card');
  }
}

// --- Reset All ---
document.getElementById('resetAllBtn').addEventListener('click', async () => {
  if (!confirm('Re-hide all revealed cards? She\'ll be able to flip them again!')) return;
  try {
    const res = await fetch('/api/cards/unreveal-all', { method: 'POST' });
    if (res.ok) await loadCards();
  } catch {
    alert('Failed to reset cards');
  }
});

// --- Helpers ---
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(dateStr) {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

// --- Change My Password ---
document.getElementById('changeMyPasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('myPassMsg');
  msg.classList.remove('visible');

  const currentPassword = document.getElementById('myCurrentPass').value;
  const newPassword = document.getElementById('myNewPass').value;

  try {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    msg.textContent = res.ok ? 'Password updated!' : (data.error || 'Failed');
    msg.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
    msg.classList.add('visible');
    if (res.ok) {
      document.getElementById('myCurrentPass').value = '';
      document.getElementById('myNewPass').value = '';
    }
  } catch {
    msg.textContent = 'Failed to update password';
    msg.style.color = 'var(--danger)';
    msg.classList.add('visible');
  }
});

// --- Change Her Password ---
async function loadUsers() {
  try {
    const res = await fetch('/api/users');
    if (!res.ok) return;
    const users = await res.json();
    const select = document.getElementById('herUserId');
    select.innerHTML = '';
    users.filter(u => u.role === 'viewer').forEach(u => {
      const opt = document.createElement('option');
      opt.value = u.id;
      opt.textContent = u.username;
      select.appendChild(opt);
    });
  } catch {}
}

document.getElementById('changeHerPasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('herPassMsg');
  msg.classList.remove('visible');

  const userId = document.getElementById('herUserId').value;
  const newPassword = document.getElementById('herNewPass').value;

  try {
    const res = await fetch(`/api/auth/change-password/${userId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json();
    msg.textContent = res.ok ? `Password updated for ${data.username}!` : (data.error || 'Failed');
    msg.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
    msg.classList.add('visible');
    if (res.ok) document.getElementById('herNewPass').value = '';
  } catch {
    msg.textContent = 'Failed to update password';
    msg.style.color = 'var(--danger)';
    msg.classList.add('visible');
  }
});

// --- Init ---
(async () => {
  await checkAuth();
  await loadCards();
  await loadUsers();
})();
