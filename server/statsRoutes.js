const router = require("express").Router();
const { query, validationResult } = require("express-validator");
const { all } = require("./database");
const { requireAuth } = require("./middleware");
router.use(requireAuth);
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00"));
const check = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });
  next();
};
router.get("/daily", [query("date").custom(validDate)], check, async (req, res, next) => {
  try {
    const row = await all("SELECT is_completed, COUNT(*) AS count FROM tasks WHERE user_id=? AND task_date=? GROUP BY is_completed", [req.session.user.id, req.query.date]);
    const completed = row.find(x => x.is_completed === 1)?.count || 0;
    const pending = row.find(x => x.is_completed === 0)?.count || 0;
    const total = completed + pending;
    res.json({ date: req.query.date, completed, pending, total, percentage: total ? Math.round(completed / total * 100) : 0 });
  } catch (err) { next(err); }
});
router.get("/weekly", [query("start").custom(validDate), query("end").custom(validDate)], check, async (req, res, next) => {
  try {
    const rows = await all(
      "SELECT task_date, COUNT(*) AS total, SUM(is_completed) AS completed FROM tasks WHERE user_id=? AND task_date BETWEEN ? AND ? GROUP BY task_date ORDER BY task_date",
      [req.session.user.id, req.query.start, req.query.end]
    );
    const total = rows.reduce((n, x) => n + x.total, 0);
    const completed = rows.reduce((n, x) => n + x.completed, 0);
    res.json({ days: rows, total, completed, pending: total - completed, percentage: total ? Math.round(completed / total * 100) : 0 });
  } catch (err) { next(err); }
});
module.exports = router;
