# InkSpace

> An editorial publishing platform designed for thoughtful writers and curious minds.

[![CI Pipeline](https://github.com/CipherCraftXIshant/InkSpace/actions/workflows/ci.yml/badge.svg)](https://github.com/CipherCraftXIshant/InkSpace/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)

---

## Overview

**InkSpace** is a modern editorial blog platform built with an emphasis on typography, minimalist design, and high-contrast aesthetics. Inspired by premium publication layouts, InkSpace provides:
- A public reader experience with editorial article presentations, category archives, and interactive exploration.
- An author workspace with metrics tracking, article drafting, and story management.
- An administrative moderation console for content and community oversight.

---

## Tech Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router DOM 7
- **Backend**: Node.js, Express 5, MongoDB, Mongoose
- **Authentication**: Google Identity Services, JWT in an HttpOnly cookie, password sign-in
- **Icons**: Lucide React
- **Animations**: Framer Motion
- **Code Quality**: Oxlint
- **CI/CD**: GitHub Actions (Continuous Integration & GitHub Pages Deployment)

---

## Project Structure

```
InkSpace/
├── .github/
│   └── workflows/
│       ├── ci.yml                 # Automated linting, audit, and build checks
│       └── deploy.yml             # Continuous deployment to GitHub Pages
├── client/
│   ├── public/
│   │   └── favicon.svg            # Platform favicon
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/            # Buttons, Inputs, Skeletons, Dev Navigator
│   │   │   ├── layout/            # Navbar, Footer, Sidebars
│   │   │   └── blog/              # Editorial BlogCard, CategoryCard
│   │   ├── layouts/               # Public, Author Dashboard, Admin Shells
│   │   ├── pages/                 # Public, Author, and Admin routes
│   │   ├── routes/                # React Router mapping
│   │   ├── data/                  # Mock editorial data
│   │   ├── index.css              # Tailwind v4 theme & typography
│   │   └── main.jsx               # Entrypoint
│   ├── package.json
│   └── vite.config.js
├── Server/
│   ├── src/
│   │   ├── config/                 # Environment and MongoDB connection
│   │   ├── controllers/            # Authentication and post handlers
│   │   ├── middleware/             # Validation, auth, errors, rate limits
│   │   ├── models/                 # Mongoose User and Post models
│   │   ├── routes/                 # Express API routes
│   │   └── services/               # Google token verification and JSON import
│   ├── data/                       # Legacy JSON import sources
│   ├── test/
│   ├── .env.example
│   └── server.js
└── LICENSE                        # MIT License
```

---

## Getting Started

### Prerequisites

- Node.js >= 20.x
- npm >= 10.x

### Installation & Development

```bash
# Clone the repository
git clone https://github.com/CipherCraftXIshant/InkSpace.git
cd InkSpace

# Install backend and frontend dependencies
npm --prefix Server install
npm --prefix client install

# Configure the backend and client environment files
Copy-Item Server/.env.example Server/.env
Copy-Item client/.env.example client/.env.local

# Start the API and frontend in separate terminals
npm run server
npm run dev
```

### Backend configuration

Set `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `FRONTEND_URL` in
`Server/.env`. Add the Google OAuth **Web application client ID** to
`GOOGLE_CLIENT_ID` in `Server/.env` and `VITE_GOOGLE_CLIENT_ID` in
`client/.env.local`; the client ID is public, but Google client secrets must
never be placed in the frontend. `FRONTEND_URL` accepts a comma-separated
allowlist of exact origins. For a separately hosted frontend/API, use HTTPS and
set `COOKIE_SECURE=true`; cross-site deployments also need
`COOKIE_SAME_SITE=none`.

On the first successful backend startup, the server imports existing JSON posts
and users into MongoDB without overwriting existing database records. Keep the
JSON files until the import has been verified and backed up.

The backend exposes `GET /api/health`, published post listing/detail, password
registration/login, Google sign-in, session lookup/logout, and authenticated
post creation. The existing author/admin screens still contain browser-local
mock content; only API-backed operations are persisted by this backend.

For GitHub Pages deployments, configure the repository Actions variables
`VITE_API_URL` (the publicly reachable Express API origin) and
`VITE_GOOGLE_CLIENT_ID`. Add the frontend origin to both the Google OAuth
client's authorized JavaScript origins and the backend `FRONTEND_URL` allowlist.
OAuth sign-in must be verified with a real client ID and authorized browser
origin.

### Production Build & Linting

```bash
# Run code linter
npm --prefix client run lint

# Build for production
npm --prefix client run build

# Run backend integration tests (requires a reachable MongoDB instance)
npm test
```

---

## License

This project is licensed under the [MIT License](LICENSE).