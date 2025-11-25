const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config(); // reads .env and put values into process.env

const app = express(); // express as object

// Middleware
app.use(cors());
app.use(express.json()); // parser to convert json request bodies to req.body objects

// Routes to check server is alive or not
app.get('/', (req, res) => {
  res.send('Local Technician Finder API is running...');
});

// Import routes
const bookingRoutes = require('./routes/bookingRoutes');
const technicianRoutes = require('./routes/technicianRoutes');
const authRoutes = require('./routes/authRoutes'); 
const adminRoutes = require('./routes/adminRoutes');
app.use('/api/admin', adminRoutes);


// Use routes
app.use('/api/bookings', bookingRoutes);
app.use('/api/technicians', technicianRoutes);
app.use('/api/auth', authRoutes); 

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000;

// to avoid warnings use things are used
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,                 
  useUnifiedTopology: true
})
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1); // stop app if DB fails
  });
