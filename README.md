# Student Portal (Next.js)

The portal UI and API now run from one Next.js application. API endpoints use Next.js Route Handlers, while MongoDB models, role checks, email, PDFs, payments, announcements, and live updates run in the Node.js server runtime.

## Run locally

1. Install Node.js and start MongoDB (local MongoDB or MongoDB Atlas).
2. In this project folder, copy `.env.example` to `.env.local` and set `MONGO_URI` and `JWT_SECRET`.
3. Set `SEED_SUPERADMIN_EMAIL` and `SEED_SUPERADMIN_PASSWORD` if you want the first Super Admin created automatically. Existing accounts are left untouched.
4. In this project folder run:

   ```powershell
   npm install
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000). The API health check is [http://localhost:3000/api/health](http://localhost:3000/api/health).

SMTP variables in `.env.local` are optional. Configure them only if you want verification emails and campus broadcasts. For Gmail use an App Password in `MAIL_PASSWORD`, not your Google account password.

Uploaded class PDFs are stored in `uploads/class-materials` while running locally. Keep `.env.local` and uploaded files private; neither belongs in a source ZIP.

## Coordinator monitoring and course expiry additions

- New courses receive a fixed expiration date 180 days after creation. The Admin dashboard includes the expiration summary, and the Admin Courses page includes a separate expiring-course table with active, expiring-soon, and expired counts.
- Student accounts are limited to two active browser/device sessions when signing in through the portal. Signing out deactivates the current device session; Coordinators can also disconnect a listed session.
- Coordinators can review student and teacher issues, update issue status, record teacher attendance, and review automatically generated student alerts.
- Students and teachers can submit issues from their dashboards using the "Report an issue or complaint" panel.

### Alert rules

- Low attendance: at least three attendance records exist and the attendance rate is below the student's configured threshold (75% by default).
- Poor assignment score: a graded submission is below 40% of the assignment's available points.
- Incomplete assignment: the due date has passed and the student has no submission.

### Setup

1. Copy `.env.example` to `.env.local` and configure MongoDB URI, JWT secret, and any mail settings used by your environment.
2. Run `npm install`.
3. Run `npm run dev` for local development or `npm run build` followed by `npm start` for production.

The project build could not be run in this environment because dependency installation did not complete. Server-side JavaScript files were checked with Node's syntax checker; please run the commands above locally and test the features against your own MongoDB data before deployment.
