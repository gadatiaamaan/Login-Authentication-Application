# Login Authentication Application at a Glance

**A full-stack sign-in system where people can see every device that's using their account and sign out of any of them.**

---

## In plain terms

Almost every app needs a sign-in page, and mistakes there are costly: leaked passwords, stolen accounts, or a "sign out" button that doesn't really sign you out.

This project gets those parts right:

- **Your password stays secret:** it's never stored, only a scrambled form that can't be turned back.
- **You can see your devices:** check where you're signed in, and sign out of a lost phone from your laptop.
- **Guessing is slow:** after five wrong passwords, that network has to wait.
- **Easy to use:** forms explain what to fix, and work on phones and with a keyboard.

It began in 2024 as the outline of an app and has since been completed.

## For engineers

A **React 19** client and an **Express 5** API with **MongoDB**, styled with **Tailwind CSS** and built with **Vite**.

- **Sessions that can be ended:** the browser holds a random token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. The database holds only its hash, so a leaked copy can't be used to sign in.
- **Password changes take effect at once:** each account has a password version, and each session records the one it started with. Changing the password raises the version in the same database step, which ends every other session.
- **Limits that hold under load:** each attempt is counted in one atomic step before the password is checked, so sending many guesses at once doesn't help.
- **Few clues for attackers:** signing in with an unknown email gives the same answer, and does the same hashing work, as a wrong password.
- **Requests from other sites are refused:** the server checks the browser's `Sec-Fetch-Site` and `Origin` headers on every change.
- **One set of rules:** the form and the server share the same checks for usernames, emails, and passwords.
- **Tested:** 27 API tests against a real MongoDB, and 5 browser tests in Chrome.

---

## A two-minute tour

Run `npm install`, then `npm run dev`, and open http://localhost:3000.

| Try this | What it shows |
|---|---|
| Submit the empty sign-up form | Each field explains its problem, and the first one is selected |
| Create an account | You're signed in and taken to your profile |
| Sign in from a private window too | Both sessions appear on the profile page |
| Sign out the other one | That window returns to sign-in when you go back to it |
| Change your password | Every other device is signed out |
| Enter a wrong password six times | The sixth is blocked, with the time left to wait |

---

## Questions and answers

**Why sessions and not JSON Web Tokens?**
A signed token stays valid until it expires, so signing out can't cancel a copied one without keeping a list on the server. Sessions make that list the starting point. The cost is a database lookup on each request, which is small here.

**What were the hardest problems?**
- **Signing in during a password change.** Someone with the old password could start a session just as the others are being deleted. Comparing password versions closes that gap, because the late session has the old version.
- **Counting guesses sent together.** Checking a limit and then adding to it lets simultaneous requests through. Here both happen in one database step, and a test sends 20 guesses at once to confirm that only five are checked.
- **Signing out cleanly.** The private page noticed that nobody was signed in and redirected before the app could show the home page. A browser test found this, and both changes now appear together.

**Why limit by network and account together?**
Locking the account itself would let anyone lock the owner out. The limit applies to one network trying one account, with a wider limit of 50 sign-ins per network.

**How is it tested?**
The API tests send real requests to a real server and database. They cover simultaneous sign-ups, copied cookies, expired sessions, requests from other sites, and attempts to end someone else's session. The browser tests use the finished app with its real cookies and security headers.

**What are its limits?**
- Emails aren't verified, so there is no password reset.
- The sign-up form says when an email is already in use, which reveals that the account exists.
- An attacker with many networks gets five guesses from each.

**What's next?**
Email verification and password reset, then passkeys.

---

## Key facts

| | |
|---|---|
| **Stack** | React 19, React Router, Tailwind CSS, Vite, Node.js, Express 5, MongoDB, Mongoose |
| **Tests** | 27 API tests and 5 browser tests: `npm test` and `npm run test:browser` |
| **Passwords** | scrypt with a random salt, 12 to 128 characters |
| **Sessions** | End after 7 days |
| **Setup** | `npm install`, then `npm run dev` |

## Links

- **Source code:** [github.com/gadatiaamaan/Login-Authentication-Application](https://github.com/gadatiaamaan/Login-Authentication-Application)
- **Run it, production settings, and the API:** [README.md](../README.md)
