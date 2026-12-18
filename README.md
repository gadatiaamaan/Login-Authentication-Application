# Login Authentication Application

[![CI](https://github.com/gadatiaamaan/Login-Authentication-Application/actions/workflows/ci.yml/badge.svg)](https://github.com/gadatiaamaan/Login-Authentication-Application/actions/workflows/ci.yml)

Accounts, sign-in, and session management, built with React, Express, and MongoDB.

**The short version:** the [Overview](docs/OVERVIEW.md) covers what it does and how it's built, in two minutes.

## Features

- **Accounts:** sign up, sign in, change your username or password, and delete your account.
- **Your devices:** see where you're signed in, and sign out of any device or all the others.
- **Protected passwords:** stored only as salted scrypt hashes.
- **Limits on guessing:** five wrong passwords block that network from the account for up to 15 minutes.
- **Clear forms:** each problem is explained next to its field. Works with a keyboard, on phones, and in light and dark themes.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or later.

```sh
git clone https://github.com/gadatiaamaan/Login-Authentication-Application.git
cd Login-Authentication-Application
npm install
npm run dev
```

Then open http://localhost:3000.

With no database set, the app downloads MongoDB the first time and runs a temporary copy. Accounts are deleted when you stop it. To keep them, copy `.env.example` to `.env` and set `MONGO` to your own database.

### In production

```sh
npm run build
npm start
```

| Setting | Meaning |
| --- | --- |
| `MONGO` | Address of the MongoDB database. Required |
| `PORT` | 3000 unless you change it |
| `TRUST_PROXY` | How many proxies are in front of the server. The limits on guessing need this to see each visitor's address |

The sign-in cookie is only sent over HTTPS, so put the server behind a host or proxy that provides it.

## Run the tests

```sh
npm test               # The API, against a real MongoDB
npm run test:browser   # The finished app, in Chrome
npm run lint
```

The browser tests use the copy of Chrome on your computer.

## Files

| Folder | Contents |
| --- | --- |
| `backend/` | The Express server: routes, database models, and the password, session, and limit code in `lib/` |
| `client/` | The React pages |
| `shared/` | The rules for usernames, emails, and passwords, used by both |
| `tests/` | API tests and browser tests |

## API

| Request | What it does |
| --- | --- |
| `POST /api/account` | Sign up |
| `PATCH /api/account` | Change the username |
| `PUT /api/account/password` | Change the password |
| `DELETE /api/account` | Delete the account |
| `GET /api/session` | Who is signed in |
| `POST /api/session` | Sign in |
| `DELETE /api/session` | Sign out |
| `GET /api/sessions` | List your sessions |
| `DELETE /api/sessions` | Sign out everywhere else |
| `DELETE /api/sessions/:id` | Sign out one device |
