# Telegram video storage setup

The backend uses `teleproto@1.237.0` (MIT), a maintained TypeScript MTProto client. Login is through a dedicated Telegram **user** account. Telegram credentials and the encrypted `StringSession` stay in the backend. Lesson nodes store an app-generated video ID; SQLite stores only video metadata and Telegram message/document references, never media bytes.

## Configure

1. Create a private channel with the dedicated account as an administrator. Open the channel from that account so it appears in its dialogs.
2. Get the API ID and API hash from `my.telegram.org`.
3. Copy `backend/env.example` to `backend/.env`; fill the Telegram values, private channel ID in `-100…` form, and Admin video password.
4. Set `TELEGRAM_SESSION_ENCRYPTION_KEY` to base64 for 32 random bytes. Set `VIDEO_PLAYBACK_SECRET` and `ADMIN_VIDEO_SESSION_SECRET` to independent random values of at least 32 characters. Keep `.env` and `backend/storage/` private and back them up securely.
5. In `backend`, run `npm run telegram:login`. Enter the dedicated account phone, Telegram login code, and optional two-step password in the local terminal. This writes `storage/telegram-session.enc`.
6. Start the backend, Admin and Learner. Admin requests a password on first video action; Learners are asked for their name when they first play a private video.

The backend resolves the private channel's access hash from the logged-in account's dialogs. Upload size is checked against Teleproto's live account/app-config-derived maximum. The Telegram account must have write access to the channel.

## Data and access

- `video_assets` stores application ID, Telegram message/document IDs, access hash, file reference, size, MIME type and filename. Telegram fields are not returned to clients.
- A lesson's existing `videoBlock` node can include `attrs.videoId`; legacy `{ attrs: { src } }` nodes remain readable and show a migration notice to re-upload privately.
- Learner playback requires an active app session, lesson membership of that video ID, and an unexpired signed application stream token. Set a lesson's gate with `PUT /api/videos/admin/lesson-access/:lessonId` and `{ "requiresEntitlement": true }`; grant or revoke an individual learner with `PUT /api/videos/admin/lesson-access/:lessonId/users/:userId` and `{ "granted": true|false }`. These endpoints require the Admin video bearer token. Current lessons default to public access.
- The signed media URL is an application endpoint and is valid for four hours to allow seeking throughout long lessons. The backend rechecks the associated app session and lesson access for each Range request.
- Serve the Admin/backend over HTTPS outside local development. This protects the Admin password and media stream in transit. This is access control, not DRM; it cannot prevent screen recording.

## Verification limits

Production builds validate TypeScript and bundling. To verify real Telegram upload/stream sizes (25 MB, 100 MB, 500 MB, and 1 GB where the account allows), configure the private account and channel above, then upload/seek each test clip from Admin and Learner. No real account credentials or channel are checked into this repository.
