// --- Floating Hearts ---
(function createHearts() {
  const bg = document.getElementById('heartsBg');
  const hearts = ['💕', '💖', '💗', '💝', '🩷', '🤍', '✨'];
  for (let i = 0; i < 15; i++) {
    const heart = document.createElement('span');
    heart.className = 'heart';
    heart.textContent = hearts[Math.floor(Math.random() * hearts.length)];
    heart.style.left = Math.random() * 100 + '%';
    heart.style.fontSize = (14 + Math.random() * 18) + 'px';
    heart.style.animationDuration = (8 + Math.random() * 12) + 's';
    heart.style.animationDelay = Math.random() * 10 + 's';
    bg.appendChild(heart);
  }
})();

// --- Auth Check ---
let currentUser = null;

async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
    if (!res.ok) throw new Error();
    currentUser = await res.json();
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

// --- Build animation emojis for animation cards ---
function createAnimationEmojis(container, content) {
  const emojis = ['💖', '✨', '💕', '🦋', '🌸', '💫', '🩷'];
  for (let i = 0; i < 8; i++) {
    const emoji = document.createElement('span');
    emoji.className = 'floating-emoji';
    emoji.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    emoji.style.left = Math.random() * 80 + 10 + '%';
    emoji.style.top = Math.random() * 80 + 10 + '%';
    emoji.style.animationDelay = (Math.random() * 2) + 's';
    emoji.style.animationDuration = (2 + Math.random() * 2) + 's';
    container.appendChild(emoji);
  }
  if (content) {
    const text = document.createElement('div');
    text.className = 'anim-text';
    text.textContent = content;
    container.appendChild(text);
  }
}

// --- Render Cards ---
function renderCard(card) {
  const flipCard = document.createElement('div');
  flipCard.className = 'flip-card';
  if (card.is_revealed) flipCard.classList.add('flipped');
  flipCard.dataset.id = card.id;

  // Front
  const front = document.createElement('div');
  front.className = 'flip-card-front';
  front.innerHTML = `
    <span class="card-emoji">${card.emoji || '💖'}</span>
    <span class="card-title">${escapeHtml(card.title || 'Open me!')}</span>
    <span class="tap-hint">tap to reveal</span>
  `;

  // Back
  const back = document.createElement('div');
  back.className = `flip-card-back type-${card.type}`;

  if (card.type === 'note') {
    back.innerHTML = `
      <div class="note-content">${escapeHtml(card.content)}</div>
      <div class="note-heart">💌</div>
    `;
  } else if (card.type === 'photo') {
    const img = document.createElement('img');
    img.src = card.content;
    img.alt = card.title || 'A surprise photo';
    img.loading = 'lazy';
    back.appendChild(img);
  } else if (card.type === 'animation') {
    const animContainer = document.createElement('div');
    animContainer.className = 'animation-container';
    createAnimationEmojis(animContainer, card.content);
    back.appendChild(animContainer);
  }

  const inner = document.createElement('div');
  inner.className = 'flip-card-inner';
  inner.appendChild(front);
  inner.appendChild(back);
  flipCard.appendChild(inner);

  // Click to flip
  flipCard.addEventListener('click', () => {
    if (!flipCard.classList.contains('flipped')) {
      flipCard.classList.add('flipped');
      fetch(`/api/cards/${card.id}/reveal`, { method: 'POST' });
    }
  });

  return flipCard;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// --- Load Cards ---
async function loadCards() {
  const container = document.getElementById('cardsContainer');
  try {
    const res = await fetch('/api/cards');
    if (!res.ok) throw new Error();
    const cards = await res.json();

    container.innerHTML = '';

    if (cards.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-emoji">🎁</div>
          <p>No surprises yet... but they're coming!</p>
        </div>
      `;
      return;
    }

    cards.forEach(card => {
      container.appendChild(renderCard(card));
    });
  } catch {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-emoji">😢</div>
        <p>Couldn't load surprises. Try refreshing!</p>
      </div>
    `;
  }
}

// --- Init ---
(async () => {
  await checkAuth();
  await loadCards();
})();
