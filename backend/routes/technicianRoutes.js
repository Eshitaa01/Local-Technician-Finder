const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Technician = require("../models/Technician");
const Booking = require("../models/Booking");
const router = express.Router();

/**
 * Middleware to verify JWT token
 */
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer "))
    return res.status(401).json({ message: "No token provided" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, "yourSecretKey");
    req.user = decoded; // attach user info (id, role)
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};

/**
 * GET /api/technicians
 */
router.get("/", async (req, res) => {
  try {
    const { service, location, search } = req.query;
    const filter = {};

    if (service)
      filter.serviceType = { $regex: new RegExp(`^${service}$`, "i") };
    if (location)
      filter.location = { $regex: new RegExp(`^${location}$`, "i") };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { experience: { $regex: search, $options: "i" } },
      ];
    }             // whole location service sorting logic

    const technicians = await Technician.find(filter)
      .select(
        "name email phone serviceType location rating experience hourlyRate verified availableSlots"
      )
      .limit(200); // limit restricts the no. of docs returned from the DB.

    res.json(technicians);
  } catch (err) {
    console.error("GET /api/technicians error:", err);
    res.status(500).json({ message: err.message });
  }
});

/**
 * POST /api/technicians/register
 */
// Self - registration process for technicians
router.post("/register", async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      serviceType,
      location,
      experience,
      hourlyRate,
      availableSlots,
    } = req.body;

    if (!name || !email || !phone || !serviceType || !location) {
      return res
        .status(400)
        .json({ message: "Please fill all required fields." });
    }

    const existingTech = await Technician.findOne({ email });
    if (existingTech) {
      return res.status(400).json({ message: "Email already registered." });
    }

    let formattedSlots = [];
    if (Array.isArray(availableSlots)) {
      formattedSlots = availableSlots.map((slot) => ({
        start: slot.start,
        end: slot.end,
      }));
    }

    const newTech = new Technician({
      name,
      email,
      phone,
      serviceType,
      location,
      experience,
      hourlyRate,
      availableSlots: formattedSlots,
      createdBySelf: true,
    });

    const savedTech = await newTech.save();
    res.status(201).json(savedTech);
  } catch (err) {
    console.error("POST /api/technicians/register error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/**
 * POST /api/technicians (admin add)
 */
// admin can add the technicians
router.post("/", async (req, res) => {
  try {
    const tech = new Technician(req.body);
    const saved = await tech.save();
    res.status(201).json(saved);
  } catch (err) {
    console.error("POST /api/technicians error:", err);
    res.status(400).json({ message: err.message });
  }
});

/**
 * PATCH /api/technicians/:id/availability
 */ 
// patch updates partially
// updates available slot for technicians
router.patch("/:id/availability", async (req, res) => {
  try {
    const { availableSlots } = req.body;

    let formattedSlots = [];
    if (Array.isArray(availableSlots)) {
      formattedSlots = availableSlots.map((slot) => ({
        start: slot.start,
        end: slot.end,
      }));
    }

    const tech = await Technician.findByIdAndUpdate(
      req.params.id,
      { availableSlots: formattedSlots },
      { new: true }
    );

    if (!tech) {
      return res.status(404).json({ message: "Technician not found" });
    }
    res.json(tech);
  } catch (err) {
    console.error("PATCH /api/technicians/:id/availability error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/**
 * GET technician by ID
 */
//fetches technicians details by id
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid technician ID" });
    }

    const tech = await Technician.findById(id);
    if (!tech) {
      return res.status(404).json({ message: "Technician not found" });
    }

    res.json(tech);
  } catch (err) {
    console.error("GET /api/technicians/:id error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/**
 * GET reviews for a technician
 */
// fetches all reviews of a technician
router.get("/:id/reviews", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid technician ID" });
    }

    const tech = await Technician.findById(id).select("reviews");
    if (!tech) {
      return res.status(404).json({ message: "Technician not found" });
    }

    res.json(tech.reviews || []);
  } catch (err) {
    console.error("GET /api/technicians/:id/reviews error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/**
 * POST review for a technician (no JWT required for now)
 */
// add a review to a technician and also calculates the average rating
router.post("/:id/reviews", async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, userName, rating, comment } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid technician ID" });
    }

    if (!rating || !comment) {
      return res.status(400).json({ message: "Rating and comment required" });
    }

    const tech = await Technician.findById(id);
    if (!tech) {
      return res.status(404).json({ message: "Technician not found" });
    }

    // supports guest review if no user id is given
    const review = {
      user: userId || "guest",
      userName: userName || "Anonymous",
      rating,
      comment,
      date: new Date(),
    };

    tech.reviews.push(review);
    tech.rating =
      tech.reviews.reduce((sum, r) => sum + r.rating, 0) / tech.reviews.length;

    await tech.save();

    res.status(201).json(review);
  } catch (err) {
    console.error("POST /api/technicians/:id/reviews error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/**
 * DELETE review (for admin control later)
 */
// delete the review and update the average rating
router.delete("/:id/reviews/:reviewId", async (req, res) => {
  try {
    const { id, reviewId } = req.params;

    const tech = await Technician.findById(id);
    if (!tech) return res.status(404).json({ message: "Technician not found" });

    tech.reviews = tech.reviews.filter(
      (rev) => rev._id.toString() !== reviewId
    );

    tech.rating =
      tech.reviews.length > 0
        ? tech.reviews.reduce((sum, r) => sum + r.rating, 0) /
          tech.reviews.length
        : 0;

    await tech.save();
    res.json({ message: "Review deleted successfully" });
  } catch (err) {
    console.error("DELETE /api/technicians/:id/reviews/:reviewId error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/**
 * GET availability for a technician on a given date
 */
// returns availability of a technician on a particular date
router.get("/:id/availability", async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid technician ID" });
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: "Provide date=YYYY-MM-DD" });
    }

    await Booking.updateMany(
      { status: "pending", expiresAt: { $lte: new Date() } },
      { $set: { status: "expired" } }
    );

    const tech = await Technician.findById(id).select("availableSlots name");
    if (!tech) return res.status(404).json({ message: "Technician not found" });

    const active = await Booking.find({
      technician: id,
      date,
      status: { $in: ["pending", "accepted"] },
    }).select("start");

    const taken = new Set(active.map((b) => b.start));

    const slots = (tech.availableSlots || []).map((s) => ({
      start: s.start,
      end: s.end,
      booked: taken.has(s.start),
    }));

    return res.json({ technicianId: id, date, slots });
  } catch (err) {
    console.error("GET /api/technicians/:id/availability error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;
