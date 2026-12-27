# Pathoniq

Coaching center management app.

- **Admin** manages students, parents, teachers, batches, fees, exams, announcements and teacher attendance.
- **Teacher** takes student attendance, enters exam marks and sees their own batches.
- **Parent** sees their child's attendance, fees, results and notices.
- **Super admin** approves centers and manages plans.

## Folders

- `server/` – Node.js + Express API, MongoDB with Mongoose.
- `client/` – React + Vite + Tailwind app.

## Requirements

- Node.js 18 or newer (Node 20+ recommended)
- MongoDB 6 or newer (local server or Atlas)

## Setup

### 1. Server

```bash
cd server
npm install
```

Create `server/.env`:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/aponiq
JWT_SECRET=put-a-long-random-string-here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

Start the API:

```bash
npm run dev
```

### 2. Client

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

### Demo data (optional)

```bash
cd server
npm run seed:demo
```

The script prints the demo admin, teacher and parent logins when it finishes.
Use the demo data for local testing only. Do not seed demo data on the live server.

Super admin: run `node src/scripts/seedSuperAdmin.js` with `SUPERADMIN_NAME`, `SUPERADMIN_PHONE` and `SUPERADMIN_PASSWORD` in `.env`.

## Tests

```bash
cd server
npm test
```

The tests use a separate test database on the MongoDB in `MONGO_URI`.
They drop that database when they finish. They never touch your real data.
To use another test database, set `TEST_MONGO_URI` in `server/.env`.

## Production

```bash
cd client && npm run build
cd ../server && NODE_ENV=production npm start
```

In production the API serves the built files from `client/dist` on the same port.
Set `CLIENT_URL` to the public address of the app.

Checklist before you go live:

- Strong `JWT_SECRET` (32+ random characters).
- `NODE_ENV=production` (turns on secure cookies).
- MongoDB Atlas with backups, or a regular `mongodump`.
- HTTPS in front of the server (for example Render or Nginx).

## Roles and access

| Action | Admin | Teacher | Parent |
| --- | --- | --- | --- |
| Students list and edit | yes | no | no |
| Take student attendance | no | own batches | no |
| Take teacher attendance | yes | no | no |
| Enroll student in a batch | yes | no | no |
| Fees and payments | yes | no | own child (view) |
| Exam marks | yes | own batches | own child (view) |
| Announcements | write | read | read |
