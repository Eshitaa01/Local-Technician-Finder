const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Technician = require("../models/Technician");
const nodemailer = require("nodemailer");

const router = express.Router();

// Configure email transporter using Gmail App Password
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER, // Gmail
    pass: process.env.EMAIL_PASS, // generated App Password
  },
});

// Reusable function to send emails
async function sendEmail(to, subject, text) {       // helper functions to send emails easily
  try {
    await transporter.sendMail({
      from: `"Local Technician Finder" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
    });
    console.log(`Email sent to ${to}`);
  } catch (err) {
    console.error("Email sending failed:", err);
  }
}

// Helper functions
function isValidDateStr(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}   //checks date format

async function expireStalePending() {
  await Booking.updateMany(
    { status: "pending", expiresAt: { $lte: new Date() } },
    { $set: { status: "expired" } }
  );
}         // expiring pending bookings

// Create a new booking request
router.post("/", async (req, res) => {
  try {
    await expireStalePending();

    const {
      technicianId,
      customerName,
      customerContact,
      customerEmail,
      date,
      startTime,
      endTime,
    } = req.body;      // extracting booking details from the request body

    if (!mongoose.Types.ObjectId.isValid(technicianId)) {
      return res.status(400).json({ message: "Invalid technician ID" });
    }                   // valid mongoDB id or not
    if (!customerName || !customerContact || !customerEmail) {
      return res
        .status(400)
        .json({ message: "Customer details required (name, contact, email)" });
    }              // all customer details are there or not
    if (!isValidDateStr(date)) {
      return res
        .status(400)
        .json({ message: "Invalid date format (YYYY-MM-DD)" });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (date < todayStr) {
      return res.status(400).json({ message: "Cannot book in the past" });
    }                   // restricting booking in the past

    // Find technician
    const tech = await Technician.findById(technicianId);
    if (!tech) return res.status(404).json({ message: "Technician not found" });

    // Check if selected time slot is valid
    const slotExists = (tech.availableSlots || []).some(
      (s) => s.start === startTime && s.end === endTime
    );
    if (!slotExists) {
      return res
        .status(400)
        .json({ message: "Selected time is not in technician slots" });
    }

    // Check for conflicting bookings
    const conflicting = await Booking.findOne({
      technician: technicianId,
      date,
      start: startTime,
      status: { $in: ["pending", "accepted"] },
    });
    if (conflicting) {
      return res.status(409).json({ message: "This time is already booked" });
    }

    // Set expiration/cancel timers
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 *60 * 60 * 1000); // 24 hr
    const cancelUntil = new Date(now.getTime() + 10 * 60 * 1000); // 10 mins

    // Create booking
    const booking = await Booking.create({
      technician: technicianId,
      customerName,
      customerContact,
      customerEmail,
      date,
      start: startTime,
      end: endTime,
      expiresAt,
      cancelUntil,
      status: "pending",
    });

    // Email: Customer confirmation
    const userMessage = `
Dear ${customerName},

Your booking with ${tech.name} has been created successfully.

Date: ${date}
Time: ${startTime} - ${endTime}
Service Type: ${tech.serviceType}

Thank you for choosing Local Technician Finder!
    `;
    sendEmail(
      customerEmail,
      "Booking Confirmation - Local Technician Finder",
      userMessage
    );

    // Email: Technician notification
    if (tech.email) {
      const techMessage = `
Hello ${tech.name},

You have a new booking request!

Customer: ${customerName}
Contact: ${customerContact}
Email: ${customerEmail}
Date: ${date}
Time: ${startTime} - ${endTime}

Please review and confirm at your earliest.

- Local Technician Finder
      `;
      sendEmail(
        tech.email,
        "New Booking Request - Local Technician Finder",
        techMessage
      );
    }

    return res.status(201).json({
      message: "Booking request created & confirmation emails sent.",
      booking,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: "This slot is already booked" });
    }
    console.error("POST /api/bookings error:", err);
    return res.status(500).json({ message: "Server error." });
  }
});

// Get all bookings
router.get("/", async (req, res) => {
  try {
    await expireStalePending();
    const bookings = await Booking.find().populate("technician");
    res.json(bookings);
  } catch (err) {
    console.error("GET /api/bookings error:", err);
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
