# Security and going live

The prototypes run on one computer and trust their user. Before anything faces the internet, close the items below. `docs/07-backend-api.md` lists what the code review of the Studio and API found.

## Must do before going public

| # | Item |
| --- | --- |
| 1 | Turn demo sign-in off: `FCG_DEMO=0`. Replace it with real sign-in (email link or SSO) and strong session cookies (`HttpOnly`, `Secure`, `SameSite=Lax`) |
| 2 | Put the Studio and API behind HTTPS on their own domain; the viewer is static on the CDN |
| 3 | Keys (Gemini, speech-to-text, storage) only in the server's secret store or environment. Never in code, the browser, the database or chat |
| 4 | Check every API route enforces its role on the server (the UI hiding a button is not security) |
| 5 | Validate and size-limit uploads; store media outside the web root; scan files |
| 6 | Rate-limit sign-in and the translation endpoint |
| 7 | Back up the database daily; test a restore |
| 8 | Keep the audit log append-only |
| 9 | Content Security Policy on the viewer and Studio; escape all user text in HTML |
| 10 | Privacy notice; collect only what accounts and playback need |

## Not included in this package (on purpose)

- The Studio's demo database (`data/fcg.db`): `node start.js` rebuilds it.
- Demo logins: written locally to `reference/studio-and-api-v3/docs/DEMO_ACCOUNTS.md` when the seed runs.
- Any API key.
