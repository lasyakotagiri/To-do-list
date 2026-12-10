# Bloom — Your Daily Planner

Bloom is a responsive, pastel-themed daily planner built with HTML, CSS, vanilla JavaScript, Node.js, Express, SQLite, bcrypt and session-based authentication.

## Features

- Individual accounts with bcrypt password hashing and SQLite-backed sessions.
- Private tasks per account, enforced by user-scoped SQL queries.
- Add, edit, delete and complete tasks.
- Date-wise task storage, including past and future dates.
- Daily totals, completed/pending counts and completion percentage.
- Calendar month view and a seven-day overview.
- Weekly productivity summary.
- Search, status, priority and category filters; priority and due-time sorting.
- Responsive desktop sidebar and mobile navigation.
- Toast messages, delete confirmation, empty states and loading feedback.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

1. Extract the ZIP and open the `bloom-daily-planner` folder in VS Code or a terminal.
2. Install packages:

   ```bash
   npm install
   ```

3. Create your environment file:

   **Windows PowerShell**
   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS / Linux**
   ```bash
   cp .env.example .env
   ```

4. Open `.env` and replace `SESSION_SECRET` with a long, random secret. For example, generate one with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

5. Start Bloom:

   ```bash
   npm start
   ```

6. Open **http://localhost:3000** in your browser and create an account.

The SQLite database and session database are created automatically in the `database/` directory the first time the server starts. Your task data remains on the machine between restarts.

## Project structure

```text
bloom-daily-planner/
├── public/
│   ├── index.html
│   ├── login.html
│   ├── signup.html
│   ├── css/style.css
│   └── js/app.js
├── server/
│   ├── database.js
│   ├── middleware.js
│   ├── authRoutes.js
│   ├── taskRoutes.js
│   └── statsRoutes.js
├── database/              # SQLite files are generated here
├── server.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## API overview

All task and statistics endpoints require a logged-in session.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Create account |
| POST | `/api/auth/login` | Start session |
| POST | `/api/auth/logout` | End session |
| GET | `/api/auth/me` | Current user |
| GET | `/api/tasks?date=YYYY-MM-DD` | Tasks for one date |
| GET | `/api/tasks/range?start=YYYY-MM-DD&end=YYYY-MM-DD` | Tasks in date range |
| POST | `/api/tasks` | Create task |
| PUT | `/api/tasks/:id` | Update task |
| PATCH | `/api/tasks/:id/toggle` | Toggle completion |
| DELETE | `/api/tasks/:id` | Delete task |
| GET | `/api/stats/daily?date=YYYY-MM-DD` | Daily statistics |
| GET | `/api/stats/weekly?start=YYYY-MM-DD&end=YYYY-MM-DD` | Weekly statistics |

## Database

`users` stores account names, unique email addresses and bcrypt password hashes. `tasks` stores each task with its owner, date, optional time, priority, category and completion state. Foreign keys and indexes are created during initialization. Every task query is scoped to the authenticated user's ID.

## Troubleshooting

- **`npm` or `node` is not recognized:** install the current Node.js LTS release, then restart the terminal.
- **Dependency installation fails on Windows:** use a current Node.js LTS version and run `npm install` again. The `sqlite3` package may need a compatible prebuilt binary or local build tools.
- **Port 3000 is busy:** set another port, such as `PORT=3001`, in `.env`, restart, and open that port.
- **Login/session issues:** make sure cookies are enabled, use the same `localhost` hostname consistently, and restart the server.
- **Database reset for development:** stop the server and remove `database/bloom.sqlite`. This permanently deletes the local accounts and tasks. The database will be recreated on next start.
- **Blank page or stale styling:** hard-refresh the browser with Ctrl+Shift+R and check the terminal for server errors.

## Security notes

This project is intended as a local portfolio project. Before deploying publicly, use HTTPS, set a strong `SESSION_SECRET`, configure secure cookies behind your HTTPS proxy, add CSRF protection and rate limiting, and review production deployment settings. Helmet security headers are enabled. Passwords are hashed with bcrypt; plaintext passwords are never stored.

## Testing checklist

Manually verify signup, duplicate email rejection, valid/invalid login, logout, protected APIs, CRUD operations, completion toggling, refresh persistence, date navigation, filters, weekly summary and mobile layout. For account isolation, create two accounts in separate browser sessions and confirm each sees only its own tasks.
