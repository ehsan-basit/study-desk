const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
router.use(requireLogin);

const PRIORITIES = ['high', 'medium', 'low'];

const userCourses = (uid) => db.prepare('SELECT * FROM courses WHERE user_id = ? ORDER BY course_name').all(uid);

// Returns the task only if it belongs to the logged-in user.
function getTask(id, uid) {
  return db
    .prepare(
      `SELECT t.*, c.course_name FROM tasks t JOIN courses c ON c.id = t.course_id
       WHERE t.id = ? AND c.user_id = ?`
    )
    .get(id, uid);
}

// Validate form input; returns { errors, data }.
function readTaskForm(body, uid) {
  const data = {
    course_id: Number(body.course_id),
    title: (body.title || '').trim(),
    description: (body.description || '').trim(),
    due_date: (body.due_date || '').trim() || null,
    priority: PRIORITIES.includes(body.priority) ? body.priority : 'medium',
    status: body.status === 'done' ? 'done' : 'pending',
  };
  const errors = [];
  if (!data.title) errors.push('Enter a task title.');
  if (!db.prepare('SELECT id FROM courses WHERE id = ? AND user_id = ?').get(data.course_id, uid)) {
    errors.push('Choose one of your courses.');
  }
  if (data.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(data.due_date)) errors.push('Enter a valid due date.');
  return { errors, data };
}

// All tasks, with search and filters.
router.get('/', (req, res) => {
  const uid = req.session.user.id;
  const { q = '', status = '', course = '', priority = '' } = req.query;

  let sql = `SELECT t.*, c.course_name FROM tasks t JOIN courses c ON c.id = t.course_id WHERE c.user_id = ?`;
  const params = [uid];
  if (q.trim()) {
    sql += ' AND (t.title LIKE ? OR t.description LIKE ?)';
    params.push(`%${q.trim()}%`, `%${q.trim()}%`);
  }
  if (['pending', 'done'].includes(status)) { sql += ' AND t.status = ?'; params.push(status); }
  if (course) { sql += ' AND t.course_id = ?'; params.push(Number(course)); }
  if (PRIORITIES.includes(priority)) { sql += ' AND t.priority = ?'; params.push(priority); }
  sql += " ORDER BY t.status = 'done', t.due_date IS NULL, t.due_date";

  res.render('tasks', {
    title: 'Tasks',
    tasks: db.prepare(sql).all(...params),
    courses: userCourses(uid),
    filters: { q, status, course, priority },
  });
});

router.get('/new', (req, res) => {
  const courses = userCourses(req.session.user.id);
  if (!courses.length) {
    req.session.flash = { type: 'error', msg: 'Add a course before adding tasks.' };
    return res.redirect('/courses');
  }
  res.render('task_form', {
    title: 'New task',
    heading: 'New task',
    action: '/tasks',
    courses,
    errors: [],
    task: { course_id: Number(req.query.course) || courses[0].id, title: '', description: '', due_date: '', priority: 'medium', status: 'pending' },
    isEdit: false,
  });
});

router.post('/', (req, res) => {
  const uid = req.session.user.id;
  const { errors, data } = readTaskForm(req.body, uid);
  if (errors.length) {
    return res.status(400).render('task_form', {
      title: 'New task', heading: 'New task', action: '/tasks', courses: userCourses(uid), errors, task: data, isEdit: false,
    });
  }
  db.prepare(
    'INSERT INTO tasks (course_id, title, description, due_date, priority, status) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(data.course_id, data.title, data.description, data.due_date, data.priority, 'pending');
  req.session.flash = { type: 'ok', msg: 'Task added.' };
  res.redirect('/tasks');
});

router.get('/:id/edit', (req, res) => {
  const task = getTask(req.params.id, req.session.user.id);
  if (!task) return res.status(404).render('error', { title: 'Not found', message: 'That task does not exist.' });
  res.render('task_form', {
    title: 'Edit task', heading: 'Edit task', action: `/tasks/${task.id}`,
    courses: userCourses(req.session.user.id), errors: [], task, isEdit: true,
  });
});

router.post('/:id', (req, res) => {
  const uid = req.session.user.id;
  const task = getTask(req.params.id, uid);
  if (!task) return res.redirect('/tasks');
  const { errors, data } = readTaskForm(req.body, uid);
  if (errors.length) {
    return res.status(400).render('task_form', {
      title: 'Edit task', heading: 'Edit task', action: `/tasks/${task.id}`,
      courses: userCourses(uid), errors, task: { ...data, id: task.id }, isEdit: true,
    });
  }
  db.prepare(
    'UPDATE tasks SET course_id=?, title=?, description=?, due_date=?, priority=?, status=? WHERE id=?'
  ).run(data.course_id, data.title, data.description, data.due_date, data.priority, data.status, task.id);
  req.session.flash = { type: 'ok', msg: 'Task saved.' };
  res.redirect('/tasks');
});

// Mark done / pending, then return to the page the user was on.
router.post('/:id/toggle', (req, res) => {
  const task = getTask(req.params.id, req.session.user.id);
  if (task) {
    db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(task.status === 'done' ? 'pending' : 'done', task.id);
  }
  res.redirect(req.get('Referer') || '/tasks');
});

router.post('/:id/delete', (req, res) => {
  const task = getTask(req.params.id, req.session.user.id);
  if (task) {
    db.prepare('DELETE FROM tasks WHERE id = ?').run(task.id);
    req.session.flash = { type: 'ok', msg: 'Task deleted.' };
  }
  res.redirect('/tasks');
});

module.exports = router;
