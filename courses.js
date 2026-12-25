const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
router.use(requireLogin);

function getCourse(id, uid) {
  return db.prepare('SELECT * FROM courses WHERE id = ? AND user_id = ?').get(id, uid);
}

router.get('/', (req, res) => {
  const courses = db
    .prepare(
      `SELECT c.*,
         (SELECT COUNT(*) FROM tasks t WHERE t.course_id = c.id AND t.status = 'pending') AS pending,
         (SELECT COUNT(*) FROM notes n WHERE n.course_id = c.id) AS notes
       FROM courses c WHERE c.user_id = ? ORDER BY c.course_name`
    )
    .all(req.session.user.id);
  res.render('courses', { title: 'Courses', courses });
});

router.post('/', (req, res) => {
  const name = (req.body.course_name || '').trim();
  if (!name) {
    req.session.flash = { type: 'error', msg: 'Enter a course name.' };
  } else {
    db.prepare('INSERT INTO courses (user_id, course_name) VALUES (?, ?)').run(req.session.user.id, name);
    req.session.flash = { type: 'ok', msg: `Added ${name}.` };
  }
  res.redirect('/courses');
});

router.get('/:id', (req, res) => {
  const course = getCourse(req.params.id, req.session.user.id);
  if (!course) return res.status(404).render('error', { title: 'Not found', message: 'That course does not exist.' });

  const tasks = db
    .prepare(
      `SELECT t.*, ? AS course_name FROM tasks t WHERE t.course_id = ?
       ORDER BY t.status = 'done', t.due_date IS NULL, t.due_date`
    )
    .all(course.course_name, course.id);
  const notes = db.prepare('SELECT * FROM notes WHERE course_id = ? ORDER BY created_at DESC, id DESC').all(course.id);

  res.render('course_detail', { title: course.course_name, course, tasks, notes });
});

router.post('/:id/delete', (req, res) => {
  const course = getCourse(req.params.id, req.session.user.id);
  if (course) {
    db.prepare('DELETE FROM courses WHERE id = ?').run(course.id); // tasks and notes are removed too
    req.session.flash = { type: 'ok', msg: `Deleted ${course.course_name} and its tasks and notes.` };
  }
  res.redirect('/courses');
});

router.post('/:id/notes', (req, res) => {
  const course = getCourse(req.params.id, req.session.user.id);
  if (!course) return res.redirect('/courses');
  const title = (req.body.title || '').trim();
  const body = (req.body.body || '').trim();
  if (!title) {
    req.session.flash = { type: 'error', msg: 'Give the note a title.' };
  } else {
    db.prepare('INSERT INTO notes (course_id, title, body) VALUES (?, ?, ?)').run(course.id, title, body);
    req.session.flash = { type: 'ok', msg: 'Note saved.' };
  }
  res.redirect(`/courses/${course.id}`);
});

module.exports = router;
