const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
router.use(requireLogin);

function getNote(id, uid) {
  return db
    .prepare(
      `SELECT n.*, c.course_name FROM notes n JOIN courses c ON c.id = n.course_id
       WHERE n.id = ? AND c.user_id = ?`
    )
    .get(id, uid);
}

router.get('/:id/edit', (req, res) => {
  const note = getNote(req.params.id, req.session.user.id);
  if (!note) return res.status(404).render('error', { title: 'Not found', message: 'That note does not exist.' });
  res.render('note_form', { title: 'Edit note', note, errors: [] });
});

router.post('/:id', (req, res) => {
  const note = getNote(req.params.id, req.session.user.id);
  if (!note) return res.redirect('/courses');
  const title = (req.body.title || '').trim();
  const body = (req.body.body || '').trim();
  if (!title) {
    return res.status(400).render('note_form', { title: 'Edit note', note: { ...note, title, body }, errors: ['Give the note a title.'] });
  }
  db.prepare('UPDATE notes SET title = ?, body = ? WHERE id = ?').run(title, body, note.id);
  req.session.flash = { type: 'ok', msg: 'Note saved.' };
  res.redirect(`/courses/${note.course_id}`);
});

router.post('/:id/delete', (req, res) => {
  const note = getNote(req.params.id, req.session.user.id);
  if (!note) return res.redirect('/courses');
  db.prepare('DELETE FROM notes WHERE id = ?').run(note.id);
  req.session.flash = { type: 'ok', msg: 'Note deleted.' };
  res.redirect(`/courses/${note.course_id}`);
});

module.exports = router;
