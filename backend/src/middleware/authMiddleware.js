const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function auth(req, res, next) {
  // Try to get token from cookies first (for same-domain requests)
  let token = req.cookies?.token;
  
  // If no cookie token, try Authorization header (for cross-domain requests)
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7); // Remove 'Bearer ' prefix
    }
  }
  
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) return res.status(401).json({ success: false, message: 'Account unavailable' });
  req.user = user;
  return next();
};
