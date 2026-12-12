# 📺 TV Tracker

A personal tracker for the TV shows and movies you watch. It remembers your
place, so you always know the next episode.

Built with Flask, SQLite and TMDB. The front end is plain HTML, CSS and
JavaScript — there is no build step.

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0-000000?style=flat&logo=flask&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat&logo=sqlite&logoColor=white)
![TMDB](https://img.shields.io/badge/Data-TMDB-01D277?style=flat)
![Accessibility](https://img.shields.io/badge/WCAG_2.2-AA-27AE60?style=flat)

**Live site:** [joyal.pythonanywhere.com](https://joyal.pythonanywhere.com)

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Run locally](#run-locally)
- [Configuration](#configuration)
- [Deploy on PythonAnywhere](#deploy-on-pythonanywhere)
- [Project structure](#project-structure)
- [Tools](#tools)
- [Maintenance](#maintenance)
- [Testing](#testing)

---

## Features

### Home page
- **Your rows first:** Continue Watching, then the shows on your list that you
  have not started.
- **Hero card:** one large backdrop for the top trending show, with an add button.
- **"Because you watch …":** a row built from the genre of your latest show.
- **Two trending rows:** Trending TV and Popular Movies.
- The page makes three TMDB calls, all in parallel. Personal rows need no call.

### Tracking
- **Episode dots:** mark or unmark a single episode from the show or season page.
- **Auto catch-up:** marking a season finale also marks the earlier episodes.
- **Bulk actions:** mark a whole season, all earlier seasons, or the whole show.
- **Quick Mark:** open the episode grid inside the season row.
- **Movie tracking:** one tap to mark a movie as watched.
- **Optimistic UI:** the change shows at once and rolls back if the server fails.

### Library
- **My Shows:** progress cards with a Completed tab.
- **My Movies:** watched and unwatched tabs.
- **Upcoming:** the next episode of every show that is still airing.
- **History:** a timeline of what you watched.
- **Search:** TV and movie search through TMDB, with posters and ratings.

### Profile
- **Stats:** episodes and movies watched, series completed, watch time,
  current and longest streak, a 52-week heatmap, top genres and a rating split.
- **Change password:** set a new password from the profile page. The current
  password is required.

### Accounts and security
- Sign up and log in with hashed passwords (Werkzeug scrypt).
- CSRF token on every form that changes data. All changes use POST.
- Rate limits on login, signup, search, password reset and password change.
- Admin area at `/admin`, limited to the names in `ADMIN_USERNAME`.
- One-time password reset links, created by an admin. No email service needed.
- Security headers, HSTS in production, and escaped output.

### Accessibility
- Visible keyboard focus and correct landmark and button roles.
- WCAG 2.2 AA colour contrast, 44×44 px touch targets, reduced-motion support.

### Reliability
- **TMDB circuit breaker:** after repeated failures the app stops calling TMDB
  for 60 seconds, so pages still load from stored data.
- Parallel TMDB calls, single-query lists instead of N+1 queries, WAL mode,
  and an in-memory cache.
- Friendly 400, 403, 404 and 500 pages.

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python, Flask 3, Jinja2 |
| Database | SQLite (WAL mode) |
| Data | TMDB API |
| Front end | HTML, CSS, JavaScript (no build step) |
| Hosting | PythonAnywhere |

---

## Run locally

You need Python 3.10 or newer and a free
[TMDB API key](https://www.themoviedb.org/settings/api).

```bash
git clone https://github.com/Joyalsensei/tv-tracker.git
cd tv-tracker

python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env          # then edit .env and set your keys
python app.py
```

Open <http://localhost:5000>.

The database file `tracker.db` is created on the first start.

---

## Configuration

The app reads a `.env` file from its own folder.

| Variable | Required | Description |
|---|---|---|
| `TMDB_API_KEY` | Yes | API key from TMDB. The app stops if it is missing. |
| `FLASK_SECRET_KEY` | Yes | Random string for session signing. |
| `FLASK_ENV` | No | Set to `production` for secure cookies and HSTS. |
| `ADMIN_USERNAME` | No | Comma-separated admin names, case-insensitive. If unset, the first account is the admin. |
| `DATABASE_PATH` | No | Path to the SQLite file. Defaults to `tracker.db` in the project folder. |

---

## Deploy on PythonAnywhere

1. Push your changes to GitHub.
2. In a PythonAnywhere **Bash** console:

   ```bash
   git clone https://github.com/Joyalsensei/tv-tracker.git ~/tv-tracker
   cd ~/tv-tracker
   python3 -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   ```

3. In the **Web** tab, add a new web app with **Manual configuration** and a
   Python 3.10+ version.
4. Set the **Source code** path to `/home/<user>/tv-tracker` and set the WSGI
   file to:

   ```python
   import sys
   path = '/home/<user>/tv-tracker'
   if path not in sys.path:
       sys.path.insert(0, path)
   from app import app as application
   ```

5. Create the environment file. The Web tab has no form for environment
   variables, but the app loads `.env` itself:

   ```bash
   cd ~/tv-tracker
   cp .env.example .env
   nano .env
   ```

   Set `TMDB_API_KEY`, `FLASK_SECRET_KEY`, `FLASK_ENV=production` and
   `ADMIN_USERNAME`.

6. Click **Reload**.

**After each push:**

```bash
cd ~/tv-tracker && git pull
```

Then press **Reload** in the Web tab.

---

## Project structure

```
tv-tracker/
├── app.py                     # Routes, auth, TMDB access, stats, APIs
├── database.py                # SQLite helpers, schema, migrations
├── wsgi.py                    # WSGI entry point
├── requirements.txt
├── .env.example
├── static/
│   ├── style.css              # All styles
│   ├── app.js                 # Shared JS: toasts, shelves, CSRF-safe posts
│   ├── manifest.json          # PWA manifest
│   └── icon.svg
├── templates/
│   ├── base.html              # Layout, top bar, bottom nav
│   ├── search.html            # Home page
│   ├── search_results.html
│   ├── show_detail.html
│   ├── season_detail.html
│   ├── movie_detail.html
│   ├── myshows.html
│   ├── mymovies.html
│   ├── upcoming.html
│   ├── history.html
│   ├── stats.html             # Profile
│   ├── change_password.html
│   ├── admin.html
│   ├── login.html, signup.html, reset_password.html
│   └── 400.html, 403.html, 404.html, 500.html
└── tools/
    ├── check_templates.py     # Compile every template
    ├── route_sweep.py         # Route regression sweep with a fake TMDB
    ├── cleanup_users.py       # Remove accounts and their data
    └── restore_from_neon.py   # Restore from a Neon Postgres dump
```

---

## Tools

```bash
python tools/check_templates.py      # compile all templates
python tools/route_sweep.py          # sweep every route, no network needed
python tools/cleanup_users.py --help # see account cleanup options
```

---

## Maintenance

### Remove user accounts

`tools/cleanup_users.py` deletes accounts and all their shows, episodes and
movies. It writes a backup file first and asks for confirmation.

```bash
python tools/cleanup_users.py --keep 6,9,10
python tools/cleanup_users.py --keep 6,9,10 --set-password Joyal
```

`--keep` lists the account ids to keep. Run it once without `--yes` to see the
names before anything is deleted.

### Change a password

Any user can change their own password at **Profile → Change password**.
An admin can also create a reset link or set a temporary password from
`/admin`.

---

## Testing

`tools/route_sweep.py` exercises every page and endpoint with a fake TMDB
client, so it needs no network and no API key.

```bash
python tools/route_sweep.py
```

`TESTING.md` holds the manual regression checklist and the bug history.

---

## About the data

Posters, backdrops and metadata come from
[TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not
endorsed or certified by TMDB.

This project is for personal use.
