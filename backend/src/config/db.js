const mongoose = require('mongoose');

async function connectDB() {
  mongoose.set('strictQuery', true);
  
  // Use environment variable, with fallback to local MongoDB
  let mongoUri = process.env.MONGODB_URI;
  
  // Log which MongoDB we're connecting to
  if (mongoUri.includes('mongodb+srv')) {
    console.log('Connecting to MongoDB Atlas (cloud)...');
  } else {
    console.log('Connecting to local MongoDB...');
  }
  
  await mongoose.connect(mongoUri);
  console.log(`✓ MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;
