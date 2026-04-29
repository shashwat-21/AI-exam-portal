# Run V2 Extension Server

This runs the additive secure-auth + secure-db APIs without touching existing project runtime.

## Start

```bash
cd /Users/shashwatsingh/Documents/ai-exam-portal
node server-v2.js
```

Default URL: `http://localhost:3001`

## Key APIs

- `POST /api/v2/auth/register`
- `POST /api/v2/auth/login`
- `GET /api/v2/auth/me`
- `POST /api/v2/auth/logout`
- `POST /api/v2/mcq` (teacher/admin)
- `GET /api/v2/mcq` (teacher/admin)
- `GET /api/v2/future-scope`
- `GET /api/v2/remaining-work`

## Notes

- Uses separate DB file: `exam_portal_extension.db`
- Original app (`server.js` and existing DB) remains untouched.
