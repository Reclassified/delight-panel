const path = require('path');
const fs = require('fs');
const fastify = require('fastify')({ logger: true });
const db = require('./db');
const bcrypt = require('bcrypt');

const JWT_SECRET = process.env.JWT_SECRET || 'delight-panel-secret-key-change-me';

// --- Plugins ---
fastify.register(require('@fastify/cookie'));
fastify.register(require('@fastify/jwt'), { secret: JWT_SECRET });
fastify.register(require('@fastify/multipart'), { limits: { fileSize: 10 * 1024 * 1024 } });
fastify.register(require('@fastify/static'), {
  root: path.join(__dirname, 'public'),
  prefix: '/',
});

// --- Auth helpers ---
function authenticate(request, reply) {
  const token = request.cookies.token;
  if (!token) {
    reply.code(401).send({ error: 'Not authenticated' });
    return null;
  }
  try {
    return fastify.jwt.verify(token);
  } catch {
    reply.code(401).send({ error: 'Invalid token' });
    return null;
  }
}

function requireAuth(request, reply) {
  return authenticate(request, reply);
}

function requireAdmin(request, reply) {
  const user = authenticate(request, reply);
  if (user && user.role !== 'admin') {
    reply.code(403).send({ error: 'Admin access required' });
    return null;
  }
  return user;
}

// --- Auth Routes ---
fastify.post('/api/auth/login', async (request, reply) => {
  const { username, password } = request.body || {};
  if (!username || !password) {
    return reply.code(400).send({ error: 'Username and password required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return reply.code(401).send({ error: 'Invalid credentials' });
  }

  const token = fastify.jwt.sign({ id: user.id, username: user.username, role: user.role });
  reply.setCookie('token', token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });

  return { success: true, role: user.role, username: user.username };
});

fastify.post('/api/auth/logout', async (request, reply) => {
  reply.clearCookie('token', { path: '/' });
  return { success: true };
});

fastify.get('/api/auth/me', async (request, reply) => {
  const user = authenticate(request, reply);
  if (!user) return;
  return { id: user.id, username: user.username, role: user.role };
});

fastify.post('/api/auth/change-password', async (request, reply) => {
  const user = requireAuth(request, reply);
  if (!user) return;

  const { currentPassword, newPassword } = request.body || {};
  if (!currentPassword || !newPassword) {
    return reply.code(400).send({ error: 'Current and new password required' });
  }
  if (newPassword.length < 6) {
    return reply.code(400).send({ error: 'New password must be at least 6 characters' });
  }

  const dbUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  if (!bcrypt.compareSync(currentPassword, dbUser.password_hash)) {
    return reply.code(401).send({ error: 'Current password is incorrect' });
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);
  return { success: true };
});

fastify.post('/api/auth/change-password/:userId', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  const { userId } = request.params;
  const { newPassword } = request.body || {};
  if (!newPassword) {
    return reply.code(400).send({ error: 'New password required' });
  }
  if (newPassword.length < 6) {
    return reply.code(400).send({ error: 'New password must be at least 6 characters' });
  }

  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!target) {
    return reply.code(404).send({ error: 'User not found' });
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, userId);
  return { success: true, username: target.username };
});

fastify.get('/api/users', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;
  const users = db.prepare('SELECT id, username, role FROM users').all();
  return users;
});

// --- Card Routes ---
fastify.get('/api/cards', async (request, reply) => {
  const user = requireAuth(request, reply);
  if (!user) return;
  const cards = db.prepare('SELECT * FROM cards ORDER BY sort_order ASC, id ASC').all();
  return cards;
});

fastify.post('/api/cards', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  const { type, title, content, emoji } = request.body || {};
  if (!type || !['note', 'photo', 'animation'].includes(type)) {
    return reply.code(400).send({ error: 'Valid type required (note, photo, animation)' });
  }

  const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM cards').get();
  const nextOrder = (maxOrder.max || 0) + 1;

  const result = db.prepare(
    'INSERT INTO cards (type, title, content, emoji, sort_order) VALUES (?, ?, ?, ?, ?)'
  ).run(
    type,
    title || 'Open me!',
    content || '',
    emoji || '💖',
    nextOrder
  );

  const card = db.prepare('SELECT * FROM cards WHERE id = ?').get(result.lastInsertRowid);
  return card;
});

fastify.put('/api/cards/:id', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  const { id } = request.params;
  const existing = db.prepare('SELECT * FROM cards WHERE id = ?').get(id);
  if (!existing) {
    return reply.code(404).send({ error: 'Card not found' });
  }

  const { type, title, content, emoji, sort_order } = request.body || {};

  db.prepare(
    'UPDATE cards SET type = ?, title = ?, content = ?, emoji = ?, sort_order = ? WHERE id = ?'
  ).run(
    type ?? existing.type,
    title ?? existing.title,
    content ?? existing.content,
    emoji ?? existing.emoji,
    sort_order ?? existing.sort_order,
    id
  );

  const card = db.prepare('SELECT * FROM cards WHERE id = ?').get(id);
  return card;
});

fastify.delete('/api/cards/:id', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  const { id } = request.params;
  const existing = db.prepare('SELECT * FROM cards WHERE id = ?').get(id);
  if (!existing) {
    return reply.code(404).send({ error: 'Card not found' });
  }

  // If it's a photo card, clean up the uploaded file
  if (existing.type === 'photo' && existing.content && existing.content.startsWith('/uploads/')) {
    const filePath = path.join(__dirname, 'public', existing.content);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  db.prepare('DELETE FROM cards WHERE id = ?').run(id);
  return { success: true };
});

fastify.post('/api/cards/:id/reveal', async (request, reply) => {
  const user = requireAuth(request, reply);
  if (!user) return;

  const { id } = request.params;
  db.prepare('UPDATE cards SET is_revealed = 1 WHERE id = ?').run(id);
  return { success: true };
});

fastify.post('/api/cards/:id/unreveal', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  const { id } = request.params;
  db.prepare('UPDATE cards SET is_revealed = 0 WHERE id = ?').run(id);
  return { success: true };
});

fastify.post('/api/cards/unreveal-all', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  db.prepare('UPDATE cards SET is_revealed = 0').run();
  return { success: true };
});

// --- File Upload ---
fastify.post('/api/upload', async (request, reply) => {
  const user = requireAdmin(request, reply);
  if (!user) return;

  const data = await request.file();
  if (!data) {
    return reply.code(400).send({ error: 'No file uploaded' });
  }

  const ext = path.extname(data.filename).toLowerCase();
  const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
  if (!allowed.includes(ext)) {
    return reply.code(400).send({ error: 'Only image files allowed (jpg, png, gif, webp)' });
  }

  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
  const uploadDir = path.join(__dirname, 'public', 'uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const filePath = path.join(uploadDir, filename);
  const writeStream = fs.createWriteStream(filePath);
  await data.file.pipe(writeStream);

  await new Promise((resolve, reject) => {
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
  });

  return { url: `/uploads/${filename}` };
});

// --- Start Server ---
const PORT = process.env.PORT || 3000;
fastify.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
  console.log(`\n  Delight Panel running at http://localhost:${PORT}\n`);
});
