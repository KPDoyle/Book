# Book Post
Personal animated greeting cards and bound books, adapted from Calendar Post. Select 1–25 pages at creation; one page is a folding card. Multi-page books have animated page turns, keyboard navigation, mobile swipes, personalised notes, picture/GIF search, custom images and signed recipient invitations. The original Calendar Post project is unchanged.

## Deployment
Import KPDoyle/Book into Vercel. Link a **private** Vercel Blob store. Set CALENDAR_KEY (new random secret), TOKEN_ENCRYPTION_KEY (new 32-byte random base64 or hex key), OWNER_EMAIL and APP_BASE_URL. The app uses separate bookpost/ prefixes and Book Post cookies. Configure optional Microsoft 365 sender using MS_CLIENT_ID, MS_CLIENT_SECRET, MS_TENANT_ID and MS_REDIRECT_URI (new Book Post domain callback /api/auth/microsoft/callback). Do not reuse the original app's secrets. Recipient invitation sending uses the device's email client; reset emails require the optional Microsoft sender. Cover artwork is loaded from the existing Calendar Post public artwork endpoints, not the existing recipient data.

Open /owner.html to create an account or set up the owner; /admin opens the creator sign-in. Run npm install and npm test locally. Page count is fixed after creation to preserve uploaded media.
