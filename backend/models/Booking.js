const mongoose = require('mongoose'); 

const bookingSchema = new mongoose.Schema(
  {
    technician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Technician',
      required: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    customerContact: {
      type: String,
      required: true,
    },
    customerEmail: {                
      type: String,
      required: true,
    },

    // booking date 
    date: {
      type: String,
      required: true,
    },

    start: {
      type: String,
      required: true,
    },
    end: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'expired'],
      default: 'pending',
    },

    expiresAt: { type: Date, required: true },
    cancelUntil: { type: Date, required: true },
  },
  { timestamps: true }
);
// hellps in removing duplicate bookings 
bookingSchema.index(
  { technician: 1, date: 1, start: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'accepted'] } },
  }
);

module.exports = mongoose.model('Booking', bookingSchema); // registers the schema and imports it like a model
