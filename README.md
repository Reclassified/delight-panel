# Delight Panel

A cute surprise wall app for couples. One person sets up surprise cards from a control panel, the other flips them to reveal love notes, photos, and animations.

![Theme: Soft pink pastels with floating hearts](https://img.shields.io/badge/theme-pastel%20pink-FFB6C1)

## Features

- **Surprise Wall** — A grid of hidden cards with 3D flip animations
- **Control Panel** — Create, edit, and delete surprise cards
- **Card Types** — Love notes, photo uploads, and animated emoji cards
- **Reveal Tracking** — See which cards have been flipped, re-hide them anytime
- **Password Management** — Change passwords for both accounts from the panel
- **Responsive** — Works on desktop and mobile

## Quick Start

```bash
git clone https://github.com/YOUR_USERNAME/delight-panel.git
cd delight-panel
npm install
npm start
```

Open `http://localhost:3000` in your browser.

## Default Credentials

| Account | Username | Password | Access |
|---------|----------|----------|--------|
| Admin | `admin` | `admin` | Control Panel |
| Viewer | `babe` | `love` | Surprise Wall |

**Change these immediately** from the Settings section in the control panel.

## Tech Stack

- [Fastify](https://fastify.dev/) — Backend server
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) — SQLite database
- [bcrypt](https://github.com/kelektiv/node.bcrypt.js) — Password hashing
- Vanilla HTML/CSS/JS — Frontend (no framework)

## Card Types

| Type | Description |
|------|-------------|
| Note | A love letter style message |
| Photo | An uploaded image |
| Animation | Text with floating emoji effects |

## Project Structure

```
delight-panel/
├── server.js          # Fastify server + API routes
├── db.js              # SQLite database setup + seeding
├── public/
│   ├── index.html     # Login page
│   ├── wall.html      # Surprise wall (viewer)
│   ├── panel.html     # Control panel (admin)
│   ├── css/style.css  # Pastel pink theme + animations
│   └── js/
│       ├── login.js   # Login logic
│       ├── wall.js    # Card flipping + rendering
│       └── panel.js   # Card CRUD + settings
├── data/              # SQLite database (auto-created)
└── public/uploads/    # Uploaded photos
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `JWT_SECRET` | (built-in) | Secret for JWT tokens — set this in production |

## Deployment

Works on any Node.js host. Just make sure the `data/` and `public/uploads/` directories are writable.

```bash
PORT=3000 JWT_SECRET=your-secret-here node server.js
```

## License

MIT
