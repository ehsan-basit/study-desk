const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, (req, res) => {
  const uid = req.session.user.id;
  const today = res.locals.today;
  const weekAhead = new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA');

  const base = `SELECT t.*, c.course_name FROM tasks t JOIN courses c ON c.id = t.course_id
                WHERE c.user_id = ? AND t.status = 'pending'`;

  const overdue = db.prepare(`${base} AND t.due_date < ? ORDER BY t.due_date`).all(uid, today);
  const thisWeek = db.prepare(`${base} AND t.due_date BETWEEN ? AND ? ORDER BY t.due_date`).all(uid, today, weekAhead);
  const later = db
    .prepare(`${base} AND (t.due_date > ? OR t.due_date IS NULL) ORDER BY t.due_date IS NULL, t.due_date LIMIT 8`)
    .all(uid, weekAhead);

  const courseCount = db.prepare('SELECT COUNT(*) AS n FROM courses WHERE user_id = ?').get(uid).n;
  const doneCount = db
    .prepare(`SELECT COUNT(*) AS n FROM tasks t JOIN courses c ON c.id = t.course_id
              WHERE c.user_id = ? AND t.status = 'done'`)
    .get(uid).n;

  res.render('dashboard', {
    title: 'Dashboard',
    overdue,
    thisWeek,
    later,
    courseCount,
    doneCount,
    pendingCount: overdue.length + thisWeek.length + later.length,
  });
});

module.exports = router;
