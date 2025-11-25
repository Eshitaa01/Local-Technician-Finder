const express = require("express");         //imports express technician models and creating a router object
const Technician = require("../models/Technician");
const router = express.Router();

// Get all technicians
//fetches all technician documents from the database.
router.get("/technicians", async (req, res) => {
  try {
    const technicians = await Technician.find();
    res.json(technicians);           //sends them as JSON response to frontend
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Verify or unverify technician
//defines a PUT route to toggle verification status.
router.put("/technicians/:id/verify", async (req, res) => {
  try {
    const technician = await Technician.findById(req.params.id);
    if (!technician) return res.status(404).json({ message: "Technician not found" });

    technician.verified = !technician.verified;
    await technician.save();

    res.json({ message: "Technician verification status updated", verified: technician.verified });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete technician
router.delete("/technicians/:id", async (req, res) => {
  try {
    await Technician.findByIdAndDelete(req.params.id);      // Finds technician by ID and deletes it from MongoDB.
    res.json({ message: "Technician deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all reviews (from all technicians)
router.get("/reviews", async (req, res) => {
  try {
    const technicians = await Technician.find({}, "name reviews"); // fetches name and reviews
    const allReviews = [];

    technicians.forEach((tech) => {
      tech.reviews.forEach((review) => {
        allReviews.push({
          _id: review._id,
          technicianName: tech.name,
          user: review.user,
          rating: review.rating,
          comment: review.comment,
        });
      });
    });

    res.json(allReviews);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete a review from a technician
router.delete("/reviews/:id", async (req, res) => {
  try {
    const { id } = req.params;        //extracting review id from url

    const technician = await Technician.findOne({ "reviews._id": id });    // searches the review with that particular id
    if (!technician) return res.status(404).json({ message: "Review not found" });

    technician.reviews = technician.reviews.filter((r) => r._id.toString() !== id); // removes the review from the arraay
    await technician.save(); //

    res.json({ message: "Review deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router; // exports this router to get saved in server.js
