const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  user: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String },
  createdAt: { type: Date, default: Date.now }
});

// blueprint that will define all feilds saved in technician collection
const technicianSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true },
    serviceType: { type: String, required: true },
    location: { type: String, required: true },
    experience: { type: String },
    hourlyRate: { type: Number },
    rating: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
    reviews: [reviewSchema],

    // slot structure
    availableSlots: [
      {
        start: { type: String, required: true }, 
        end: { type: String, required: true }
      }
    ],

    createdBySelf: { type: Boolean, default: true }
  },
  { timestamps: true }
);

technicianSchema.index({ serviceType: 1, location: 1 }); // real location-service sorting search point

module.exports = mongoose.model('Technician', technicianSchema);
