const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { User, ROLES } = require("../models/User");
const { httpError } = require("../middlewares/auth");

const SALT_ROUNDS = 12;
// Compared against when the email doesn't exist, so response time doesn't reveal which emails are admins.
const DUMMY_HASH = bcrypt.hashSync("dummy", SALT_ROUNDS);

// POST /api/auth/login (admins only: the query always filters role: admin). Returns the JWT; the client stores it.
const login = async (req, res) => {
  // The body is checked by validators/auth.validator.js before this runs
  const { email, password } = req.body;

  const user = await User.findOne({
    email: email.toLowerCase().trim(),
    role: ROLES.ADMIN,
  }).select("+passwordHash");
  const valid = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );
  if (!user || !valid) throw httpError(401, "Invalid email or password");

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    },
  );
  res.json({
    token,
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
    },
  });
};

// POST /api/auth/admins (developers only: the x-admin-secret header is checked by middlewares/adminSecret.js,
// never called by the client)
const createAdmin = async (req, res) => {
  const { firstName, lastName, email, password } = req.body;

  // role is set here, never read from the body
  const user = await User.create({
    firstName,
    lastName,
    email,
    role: ROLES.ADMIN,
    passwordHash: await bcrypt.hash(password, SALT_ROUNDS),
  });
  res.status(201).json({
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
    },
  });
};

module.exports = { login, createAdmin };
