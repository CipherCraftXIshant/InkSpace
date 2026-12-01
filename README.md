# InkSpace — Stories Worth Sharing. Ideas Worth Reading.

<p align="center">
  <img src="https://img.shields.io/badge/INKSPACE-Editorial%20Publishing-111111?style=for-the-badge" alt="InkSpace"/>
  <img src="https://img.shields.io/badge/Status-In%20Development-8B5CF6?style=for-the-badge" alt="In Development"/>
</p>

<p align="center">
  <strong>A modern, editorial-style blogging platform built for readers, writers, and curious minds.</strong>
  <br/>
  Discover ideas. Create stories. Build a community around what matters.
</p>

<p align="center">
  <a href="#-overview">Overview</a> •
  <a href="#-features">Features</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-roadmap">Roadmap</a>
</p>

---

## ✦ Overview

InkSpace is a full-stack blog platform designed to bring a clean, distraction-free reading experience together with a powerful writing and content-management workflow.

Inspired by modern editorial websites, InkSpace focuses on thoughtful typography, immersive article layouts, intuitive navigation, and a streamlined publishing experience.

Whether someone wants to explore technology, share a personal perspective, or publish their next big idea, InkSpace aims to provide a place where good stories find their readers.

The project is built with a responsive React + Tailwind CSS frontend paired with an Express.js + MongoDB backend secured by JWT sessions and Google OAuth.

> **Our philosophy:** Great content deserves an equally thoughtful experience.

### ✧ What makes InkSpace different?

- **Editorial-first design** — clean layouts, expressive typography, and content-focused interfaces.
- **A writer-centric workflow** — a dedicated space to draft, organize, edit, and publish articles.
- **Discoverability by design** — categories, tags, search, and related content.
- **A modular architecture** — reusable React components and clearly separated backend responsibilities.
- **Learning through implementation** — built step by step, from frontend fundamentals to backend APIs and authentication.

---

## 🚀 Features

### 📖 Reading & Discovery
- Responsive editorial homepage.
- Featured and popular articles.
- Article discovery through categories and tags.
- Search, filtering, and sorting.
- Individual article pages with readable typography.
- Author information and estimated reading time.
- Related article recommendations.

### ✍️ Writing & Publishing
- Dedicated author dashboard.
- Create, edit, and manage blog posts.
- Draft and published content states.
- Article metadata, categories, and tags.
- Cover image support.
- Markdown authoring and preview, planned as part of the editor.
- Post-management interface.

### 👤 User Experience
- Login and registration interfaces.
- User profile and settings.
- Bookmarked articles.
- Like and comment interactions.
- Responsive layouts for desktop, tablet, and mobile.

### 🛡️ Administration
- Admin dashboard.
- User and role management.
- Content management.
- Comment moderation.
- Platform overview and statistics.

> [!NOTE]  
> **Implementation note:** The feature list describes the platform's intended scope. Individual capabilities will become available as their development phases are completed. Real authentication, persistent interactions, and administrative permissions require backend implementation.

---

## 🎨 Design Philosophy

InkSpace uses a minimal, editorial visual language designed to keep attention on the content.

| Element | Design direction |
| :--- | :--- |
| **Typography** | Expressive serif headlines and readable sans-serif interface text |
| **Colors** | Warm white, near-black, muted gray, restrained accents |
| **Layout** | Generous whitespace and balanced editorial grids |
| **Components** | Reusable cards, forms, navigation, and content sections |
| **Interactions** | Subtle transitions, image hover effects, clear feedback |
| **Responsiveness** | Adaptable layouts across screen sizes |
| **Accessibility** | Semantic structure, visible focus states, keyboard-friendly controls |

---

## 🛠️ Tech Stack

### Frontend

<p>
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React"/>
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite"/>
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS"/>
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript"/>
</p>

- **React** — component-based user interfaces.
- **Vite** — development server and build tooling.
- **Tailwind CSS** — responsive styling and design consistency.
- **React Router** — client-side navigation.
- **Lucide React** — interface icons.
- **Motion** — UI animations, if included in the current setup.

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router DOM 7
- **Backend**: Node.js, Express 5, MongoDB, Mongoose
- **Authentication**: Google Identity Services, JWT in an HttpOnly cookie, password sign-in
- **Icons**: Lucide React
- **Animations**: Framer Motion
- **Code Quality**: Oxlint
- **CI/CD**: GitHub Actions (Continuous Integration & GitHub Pages Deployment)

---

## 🏗️ Architecture

InkSpace separates the user interface, API communication, server-side logic, and MongoDB persistence.

```mermaid
flowchart TD
    A[React + Tailwind Frontend] --> B[API Service Layer]
    B -->|HTTP + JSON + HttpOnly JWT / Bearer| C[Express 5 HTTP Server]
    C --> D[Security, CORS & Origin Middleware]
    D --> E[Auth & Role Middleware]
    E --> F[Route Handlers & Controllers]
    F --> G[Mongoose ODM Models]
    G --> H[(MongoDB: users)]
    G --> I[(MongoDB: posts)]
    G --> J[(MongoDB: comments)]
```

### Request lifecycle

1. A user interacts with a page or form.
2. The frontend sends an HTTP request through [`client/src/services/api.js`](client/src/services/api.js) with credentials (`inkspace_session` cookie or Bearer JWT).
3. The Express server applies Helmet, CORS, origin checks, and rate-limiting middleware.
4. `express-validator` and JWT `authenticate` / `requireRole` middleware validate inputs and permissions.
5. Controllers process business logic through Mongoose schemas (`User`, `Post`, `Comment`).
6. The server returns a structured JSON response to the frontend.

---

## 📂 Project Structure

```text
InkSpace/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/            # Buttons, Inputs, ProtectedRoute, GoogleSignInButton
│   │   │   ├── layout/            # Navbar, Footer, Sidebars
│   │   │   └── blog/              # Editorial BlogCard, CategoryCard
│   │   ├── layouts/               # Public, Author Dashboard, Admin Shells
│   │   ├── pages/                 # Public, Author, and Admin routes
│   │   ├── routes/                # React Router mapping
│   │   ├── services/              # API client (api.js)
│   │   ├── context/               # AuthContext, ThemeContext
│   │   ├── data/                  # Mock editorial fallback data
│   │   ├── index.css              # Tailwind v4 theme & typography
│   │   └── main.jsx               # Entrypoint
│   ├── package.json
│   └── vite.config.js
├── Server/
│   ├── src/
│   │   ├── config/                # Environment and MongoDB connection
│   │   ├── controllers/           # Auth, Post, Comment, and User controllers
│   │   ├── middleware/            # Validation, JWT auth, errors, rate limits, origin check
│   │   ├── models/                # Mongoose User, Post, and Comment models
│   │   ├── routes/                # Express API routes
│   │   ├── services/              # Google token verification and legacy JSON import
│   │   └── utils/                 # Errors, scrypt password hashing, JWT session cookies
│   ├── data/                      # Legacy JSON import sources
│   ├── test/                      # Automated Express + MongoDB + supertest suite
│   ├── .env.example
│   ├── server.js
│   └── package.json
├── package.json
└── LICENSE                        # MIT License
```

---

## ⚙️ Getting Started

### Prerequisites

Install the following before running the project:
- [Node.js](https://nodejs.org/) (>= 20.x recommended)
- **npm** — included with Node.js
- [MongoDB](https://www.mongodb.com/) — local `mongod` or MongoDB Atlas URI
- **Git** — for version control

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd InkSpace
```

### 2. Install dependencies & configure environment

```bash
# Install backend and frontend dependencies
npm --prefix Server install
npm --prefix client install

# Configure the backend and client environment files
cp Server/.env.example Server/.env
cp client/.env.example client/.env.local
```

### 3. Start backend and frontend

```bash
# Terminal 1: Start Express + MongoDB backend (port 4000)
npm run server

# Terminal 2: Start Vite React frontend (port 5173)
npm run dev
```
Open the local URL printed by Vite in your terminal (`http://localhost:5173`).

### Backend configuration

Set `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `FRONTEND_URL` in `Server/.env`. Add the Google OAuth **Web application client ID** to `GOOGLE_CLIENT_ID` in `Server/.env` and `VITE_GOOGLE_CLIENT_ID` in `client/.env.local`; the client ID is public, but Google client secrets must never be placed in the frontend. `FRONTEND_URL` accepts a comma-separated allowlist of exact origins. For a separately hosted frontend/API, use HTTPS and set `COOKIE_SECURE=true`; cross-site deployments also need `COOKIE_SAME_SITE=none`.

On first startup, the server idempotently imports legacy JSON posts and users from `Server/data/` into MongoDB without overwriting existing records.

### Production Build, Linting & Tests

```bash
# Run code linter
npm --prefix client run lint

# Build for production
npm --prefix client run build

# Run backend integration tests (requires a reachable MongoDB instance)
npm test
```

### Verify the API

After starting the server, the health-check endpoint is available at:
```text
http://localhost:4000/api/health
```

---

## 🔌 API Overview

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Check server and MongoDB availability |
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate user and set JWT session cookie |
| `POST` | `/api/auth/google` | Public | Authenticate or link account with Google ID token |
| `GET` | `/api/auth/me` | Protected (JWT) | Retrieve current authenticated user profile |
| `PATCH` | `/api/auth/profile` | Protected (JWT) | Update current user's name, avatar, headline, bio |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/posts` | Public | Retrieve published posts (search, category, sort, pagination) |
| `GET` | `/api/posts/my/posts` | Protected (Author/Admin) | Retrieve all posts authored by current user |
| `GET` | `/api/posts/:slug` | Public / Author | Retrieve an article by slug |
| `POST` | `/api/posts` | Protected (Author/Admin) | Create a new post |
| `PUT` | `/api/posts/:id` | Protected (Owner/Admin) | Update an existing post |
| `DELETE` | `/api/posts/:id` | Protected (Owner/Admin) | Delete a post |
| `POST` | `/api/posts/:id/like` | Public | Increment article like counter |
| `GET` | `/api/comments/post/:slug` | Public | Retrieve approved article comments |
| `POST` | `/api/comments` | Public / Optional Auth | Create a comment |
| `DELETE` | `/api/comments/:id` | Protected (Owner/Admin) | Delete a comment |
| `PATCH` | `/api/comments/:id/moderate` | Protected (Admin) | Approve or flag a comment |
| `GET` | `/api/users` | Protected (Admin) | List and filter users |
| `PATCH` | `/api/users/:id/role` | Protected (Admin) | Update user role or status |
| `GET` | `/api/users/stats/overview` | Protected (Admin) | Retrieve aggregate platform statistics |

---

## 🗺️ Roadmap

- [x] Frontend foundation and editorial UI
- [x] Express 5 REST API architecture
- [x] MongoDB & Mongoose persistence (`User`, `Post`, `Comment`)
- [x] Password authentication, Google OAuth, and JWT HttpOnly sessions
- [x] Blog post CRUD, likes, and publishing workflow
- [x] Comments API and moderation controls
- [x] Admin user management & overview statistics API
- [x] Automated backend integration tests (`supertest`) & frontend lint/build CI
- [ ] Production deployment & cloud hosting

---

## 🔐 Security Considerations

Security is an important part of building a publishing platform.

- Validate and normalize incoming request data.
- Hash passwords instead of storing them in plain text.
- Enforce authorization on the server for protected operations.
- Sanitize user-generated content before rendering it as HTML.
- Restrict request sizes and handle malformed JSON.
- Configure CORS for explicitly allowed frontend origins.
- Avoid committing secrets, credentials, or private environment files.
- Treat JSON storage as development infrastructure, not production storage.

---

## 🧪 Testing

As development progresses, test:
- API responses and HTTP status codes.
- Invalid input and malformed requests.
- Post creation, editing, publishing, and deletion.
- Persistence after server restarts.
- Authentication and access-control rules.
- Search, filtering, and pagination.
- Responsive layouts and accessibility.
- Error states and broken-resource handling.

*Only mark tests as passing after they have actually been run.*

---

## 🤝 Contributing

InkSpace is a learning-focused project, and improvements are welcome.

1. Fork the repository.
2. Create a feature branch:
   ```bash
   git checkout -b feature/your-feature
   ```
3. Implement your changes with clear, focused commits.
4. Test your changes locally.
5. Open a pull request explaining the change.

Keep pull requests focused, avoid unrelated changes, and update documentation whenever behavior changes.

---

## 🌱 Future Possibilities

Potential improvements after the core platform is complete:
- Richer Markdown editing and autosave.
- Image hosting and upload support.
- Improved article discovery and recommendations.
- SEO metadata and social sharing previews.
- Newsletter subscriptions.
- Performance optimization and caching.
- Migration from JSON files to a persistent database.
- Automated tests and continuous integration.

*These are future possibilities, not claims about current functionality.*

---

## 👨‍💻 Author

**Ishant Sharma**  
Computer Science Student | Aspiring Software Engineer  
GitHub: [@CipherCraftXIshant](https://github.com/CipherCraftXIshant)

---

## 📄 License

Choose a license before distributing the project publicly. If you decide to use the MIT License, add a LICENSE file containing the appropriate license text and update this section accordingly.

---

<p align="center">
  <strong>InkSpace</strong>
  <br/>
  <em>Every idea deserves a space. Every story deserves a reader.</em>
</p>

<p align="center">
  Built with curiosity, code, and a love for good stories.
</p>
