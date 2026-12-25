# Study Desk – Student Task & Notes Manager

Semester project for Web Frameworks (Node.js + Express).

## Run it

1. Install Node.js 18 or newer from https://nodejs.org
2. In this folder, run:

       npm install
       npm start

3. Open http://localhost:3000 and create an account.

The SQLite database file (`data.sqlite`) is created automatically on first run.
Set your own session secret before deploying: `SESSION_SECRET=your-long-random-text npm start`

## Features

- Register, log in, log out (bcrypt password hashing, express-session)
- Courses: add and delete
- Tasks: add, edit, delete, due date, mark done or pending
- Notes: add, edit, delete under each course
- Dashboard: overdue, due in 7 days, coming up later
- Optional features included: search and filter tasks, priority labels (high, medium, low)
- Not included: email reminders (see ideas below)

## Folder map

    app.js                 server setup, sessions, route mounting
    db.js                  SQLite connection and table creation
    middleware/auth.js     requireLogin check
    routes/                auth, dashboard, courses, tasks, notes
    views/                 EJS pages and partials
    public/style.css       styles

## Database

    users   (id, name, email, password)
    courses (id, user_id -> users, course_name)
    tasks   (id, course_id -> courses, title, description, due_date, status, priority)
    notes   (id, course_id -> courses, title, body, created_at)

Tasks and notes are separate tables. Deleting a course deletes its tasks and notes.

## Optional next step: email reminders

Install `nodemailer` and `node-cron`. Run a daily cron job that selects pending tasks
due tomorrow (join tasks, courses, users) and emails each user.

## Known limits (mention in your viva)

- Sessions use the default in-memory store, which is fine for a demo but resets on restart.
  For production use `connect-sqlite3` or similar.
- No CSRF tokens. Adding the `csurf` replacement `csrf-csrf` would be the next security step.
