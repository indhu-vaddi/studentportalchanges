# Student Portal – Coordinator pages update

This package contains the project source plus four dedicated Coordinator pages.

## Added routes
- `/dashboard/coordinator/devices`
- `/dashboard/coordinator/teacher-attendance`
- `/dashboard/coordinator/issues`
- `/dashboard/coordinator/alerts`

## What changed
- Added `components/portal/CoordinatorSectionPage.jsx`.
- Added one App Router `page.jsx` for each Coordinator destination.
- Reuses the project's existing `coordinatorApi`, authentication context, role-protected `DashboardShell`, MongoDB-backed APIs, and live-update hook.
- Student Alerts uses live calculated records from the existing API. It includes KPI summaries, severity/category filters, search, a details dialog, and refresh.
- Device connections support disconnecting active sessions.
- Teacher attendance supports recording present/absent/late/leave and viewing recent records.
- Issue management supports searching and changing issue status.

## Install / run
1. Extract this ZIP into a new folder or make a backup of your current project first.
2. Copy your existing `.env.local` into the project root. This package intentionally does not include `.env.local` or secrets.
3. From the project root run:
   ```powershell
   npm install
   npm run dev
   ```
4. Sign in as a Coordinator and open the four new sidebar links.

## Important notes
- This source package omits generated `.next` output and `node_modules`; npm will recreate dependencies/build output.
- Student Alerts are currently calculated from existing attendance, published assignments, and submission records by the existing backend endpoint. The page does not create permanent manual alerts, add notes, or persist a resolved/read state yet. Those require an Alert collection and corresponding authenticated API operations.
- The project currently contains a `CoordinatorOperations` dashboard panel as well. This update adds dedicated routes without removing that existing dashboard panel.
- Review and rotate any credentials or JWT secret that were previously shared in chat or included in a local archive.
