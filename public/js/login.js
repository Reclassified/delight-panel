// --- Floating Hearts ---
(function createHearts() {
  const bg = document.getElementById('heartsBg');
  const hearts = ['💕', '💖', '💗', '💝', '🩷', '🤍', '✨'];
  for (let i = 0; i < 20; i++) {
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

// --- Check if already logged in ---
(async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const user = await res.json();
      window.location.href = user.role === 'admin' ? '/panel.html' : '/wall.html';
    }
  } catch {}
})();

// --- Login Form ---
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorMsg = document.getElementById('errorMsg');
  errorMsg.classList.remove('visible');

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  if (!username || !password) {
    errorMsg.textContent = 'Please fill in both fields';
    errorMsg.classList.add('visible');
    return;
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      errorMsg.textContent = data.error || 'Something went wrong';
      errorMsg.classList.add('visible');
      return;
    }

    window.location.href = data.role === 'admin' ? '/panel.html' : '/wall.html';
  } catch (err) {
    errorMsg.textContent = 'Could not connect to server';
    errorMsg.classList.add('visible');
  }
});
