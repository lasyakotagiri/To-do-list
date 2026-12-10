const router = require("express").Router();
const bcrypt = require("bcrypt");
const { body, validationResult } = require("express-validator");
const { run, get } = require("./database");
const { requireAuth } = require("./middleware");

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });
  next();
};

router.post("/signup", [
  body("name").trim().isLength({ min: 2, max: 60 }).withMessage("Please enter a name between 2 and 60 characters."),
  body("email").trim().isEmail().normalizeEmail().withMessage("Enter a valid email address."),
  body("password").isLength({ min: 8, max: 72 }).withMessage("Password must be at least 8 characters.")
], validate, async (req, res, next) => {
  try {
    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const existing = await get("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) return res.status(409).json({ error: "An account with this email already exists." });
    const password_hash = await bcrypt.hash(req.body.password, 12);
    const result = await run("INSERT INTO users(name,email,password_hash) VALUES(?,?,?)", [name, email, password_hash]);
    req.session.regenerate(err => {
      if (err) return next(err);
      req.session.user = { id: result.id, name, email };
      res.status(201).json({ user: req.session.user });
    });
  } catch (err) { next(err); }
});

router.post("/login", [
  body("email").trim().isEmail().withMessage("Enter a valid email address."),
  body("password").notEmpty().withMessage("Enter your password.")
], validate, async (req, res, next) => {
  try {
    const email = req.body.email.trim().toLowerCase();
    const user = await get("SELECT * FROM users WHERE email = ?", [email]);
    if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    req.session.regenerate(err => {
      if (err) return next(err);
      req.session.user = { id: user.id, name: user.name, email: user.email };
      res.json({ user: req.session.user });
    });
  } catch (err) { next(err); }
});

router.post("/logout", (req, res, next) => {
  req.session.destroy(err => {
    if (err) return next(err);
    res.clearCookie("bloom.sid", { httpOnly: true, sameSite: "lax" });
    res.json({ message: "You have been logged out." });
  });
});

router.get("/me", requireAuth, (req, res) => res.json({ user: req.session.user }));
module.exports = router;
