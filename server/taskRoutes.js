const router = require("express").Router();
const { body, param, query, validationResult } = require("express-validator");
const { run, get, all } = require("./database");
const { requireAuth } = require("./middleware");
router.use(requireAuth);

const categories = ["Work", "Learning", "Personal", "Health", "Shopping", "Other"];
const priorities = ["High", "Medium", "Low"];
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00"));
const check = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });
  next();
};
const taskRules = [
  body("title").trim().isLength({ min: 1, max: 120 }).withMessage("Task title is required (maximum 120 characters)."),
  body("description").optional({ nullable: true }).isString().isLength({ max: 1000 }).withMessage("Description must be under 1000 characters."),
  body("task_date").custom(validDate).withMessage("Choose a valid task date."),
  body("due_time").optional({ nullable: true, checkFalsy: true }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage("Choose a valid due time."),
  body("priority").isIn(priorities).withMessage("Choose a valid priority."),
  body("category").isIn(categories).withMessage("Choose a valid category.")
];
const fields = body => [
  body.title.trim(), body.description || "", body.task_date, body.due_time || "",
  body.priority, body.category
];

router.get("/", [
  query("date").custom(validDate).withMessage("A valid date is required.")
], check, async (req, res, next) => {
  try {
    const rows = await all(
      "SELECT * FROM tasks WHERE user_id = ? AND task_date = ? ORDER BY is_completed ASC, CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, CASE WHEN due_time = '' THEN 1 ELSE 0 END, due_time, id DESC",
      [req.session.user.id, req.query.date]
    );
    res.json({ tasks: rows });
  } catch (err) { next(err); }
});

router.get("/range", [
  query("start").custom(validDate).withMessage("A valid start date is required."),
  query("end").custom(validDate).withMessage("A valid end date is required.")
], check, async (req, res, next) => {
  try {
    if (req.query.start > req.query.end) return res.status(400).json({ error: "Start date must be before end date." });
    const rows = await all("SELECT * FROM tasks WHERE user_id = ? AND task_date BETWEEN ? AND ? ORDER BY task_date, due_time, id", [req.session.user.id, req.query.start, req.query.end]);
    res.json({ tasks: rows });
  } catch (err) { next(err); }
});

router.post("/", taskRules, check, async (req, res, next) => {
  try {
    const result = await run(
      "INSERT INTO tasks(user_id,title,description,task_date,due_time,priority,category) VALUES(?,?,?,?,?,?,?)",
      [req.session.user.id, ...fields(req.body)]
    );
    const task = await get("SELECT * FROM tasks WHERE id = ? AND user_id = ?", [result.id, req.session.user.id]);
    res.status(201).json({ task });
  } catch (err) { next(err); }
});

router.put("/:id", [param("id").isInt({ min: 1 }).withMessage("Invalid task."), ...taskRules], check, async (req, res, next) => {
  try {
    const result = await run(
      "UPDATE tasks SET title=?,description=?,task_date=?,due_time=?,priority=?,category=?,updated_at=datetime('now') WHERE id=? AND user_id=?",
      [...fields(req.body), Number(req.params.id), req.session.user.id]
    );
    if (!result.changes) return res.status(404).json({ error: "Task not found." });
    const task = await get("SELECT * FROM tasks WHERE id=? AND user_id=?", [Number(req.params.id), req.session.user.id]);
    res.json({ task });
  } catch (err) { next(err); }
});

router.patch("/:id/toggle", [param("id").isInt({ min: 1 })], check, async (req, res, next) => {
  try {
    const task = await get("SELECT * FROM tasks WHERE id=? AND user_id=?", [Number(req.params.id), req.session.user.id]);
    if (!task) return res.status(404).json({ error: "Task not found." });
    await run("UPDATE tasks SET is_completed=?,updated_at=datetime('now') WHERE id=? AND user_id=?", [task.is_completed ? 0 : 1, task.id, req.session.user.id]);
    const updated = await get("SELECT * FROM tasks WHERE id=? AND user_id=?", [task.id, req.session.user.id]);
    res.json({ task: updated });
  } catch (err) { next(err); }
});

router.delete("/:id", [param("id").isInt({ min: 1 })], check, async (req, res, next) => {
  try {
    const result = await run("DELETE FROM tasks WHERE id=? AND user_id=?", [Number(req.params.id), req.session.user.id]);
    if (!result.changes) return res.status(404).json({ error: "Task not found." });
    res.json({ message: "Task deleted." });
  } catch (err) { next(err); }
});
module.exports = router;
