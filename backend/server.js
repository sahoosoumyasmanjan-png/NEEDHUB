require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const initializeSocket = require('./src/socket');
const ensureAdminExists = require('./src/migrations/ensure-admin');

const port = process.env.PORT || 5000;

// Warn about unconfigured Razorpay credentials at startup
const rzKeyId = process.env.RAZORPAY_KEY_ID || '';
const rzSecret = process.env.RAZORPAY_KEY_SECRET || '';
if (!rzKeyId || rzKeyId.includes('REPLACE') || !rzSecret || rzSecret.includes('REPLACE')) {
  console.warn('⚠️  RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured.');
  console.warn('   Set real test keys from https://dashboard.razorpay.com/app/keys');
  console.warn('   Online payments will return 502 until credentials are set.');
}

connectDB()
  .then(async () => {
    // Ensure admin user exists
    await ensureAdminExists();
    
    const server = http.createServer(app);
    initializeSocket(server, app);
    server.listen(port, () => console.log(`NEEDHUB server running on port ${port}`));
  })
  .catch((error) => {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  });
