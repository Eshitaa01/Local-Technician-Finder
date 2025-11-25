const express = require("express");
const jwt = require("jsonwebtoken");    // importing jwt token
const User = require("../models/User"); // importing user model

const router = express.Router(); // router object which will make things easy in gathering in server.js

// Generate JWT
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, "yourSecretKey", { expiresIn: "7d" });
};

// Signup
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;    // extracting details from request body

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "User already exists" });

    const user = await User.create({ name, email, password, role });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (user && (await user.matchPassword(password))) {
      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: generateToken(user._id, user.role),
      });
    } else {
      res.status(400).json({ message: "Invalid email or password" });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
