# Book Post

Personal animated greeting cards and bound books, adapted from [Calendar Post](https://github.com/KPDoyle/Christmas). Select 1–25 pages at creation; one page is a folding card. Multi-page books have animated page turns, keyboard navigation, mobile swipes, personalised notes, GIF search, custom images and signed recipient invitations. The original Calendar Post project is unchanged.

## Features

- Owner / organiser signup, sign-in, logout, password change and optional Microsoft 365 password-reset email
- Studio start chooser: create new, use an existing book as a template, or open a saved book
- Per-recipient books with To / From / dedication, interests, preset or uploaded cover backgrounds
- Page editor: personal notes, animation search, JPEG/GIF/WebP photo uploads
- Private signed invite and preview links, copy + mailto share, inline preview iframe
- Recipient view with gift letter, animated page turns, keyboard and swipe navigation
- Navy and gold themed chrome with snowfall atmosphere; illustrated scene catalog self-hosted in `public/scenes` and `public/hd`

## Deployment

Import `KPDoyle/Book` into Vercel. Link a **private** Vercel Blob store (`BLOB_READ_WRITE_TOKEN` is set by the Blob integration). Set:

| Variable | Required | Notes |
| --- | --- | --- |
| `CALENDAR_KEY` | yes | Random secret used for invite/preview HMAC signatures and one-time owner setup |
| `TOKEN_ENCRYPTION_KEY` | yes | ≥32-byte random base64 or hex key for session MAC and encrypted MS tokens |
| `BLOB_READ_WRITE_TOKEN` | yes | Provided by the private Blob store integration |
| `OWNER_EMAIL` | recommended | Primary owner email (defaults to `kevin.doyle@adarogroup.eu`) |
| `APP_BASE_URL` | recommended | Public origin used in password-reset links |
| `MS_CLIENT_ID` | for reset email | Entra app client ID |
| `MS_CLIENT_SECRET` | for reset email | Entra client secret **Value** |
| `MS_TENANT_ID` | for reset email | Directory (tenant) ID |
| `MS_REDIRECT_URI` | for reset email | `https://<your-book-domain>/api/auth/microsoft/callback` |
| `MS_SENDER_EMAIL` | optional | Defaults to `OWNER_EMAIL` |

Use **separate** secrets from Calendar Post. Blob paths use a `bookpost/` prefix and cookies use `__Host-bp_*` names. Recipient invitations open the device mail client (`mailto:`); password-reset emails need the optional Microsoft Graph sender.

Open `/owner.html` (or `/admin`) to create an account or set up the owner. Run `npm install` and `npm test` locally. Page count is fixed after creation to preserve uploaded media.

## Local development

```bash
npm install
npm test
npx --yes serve public
```

API routes need Vercel Blob credentials and the env vars above (for example via `vercel env pull` or `vercel dev`).
