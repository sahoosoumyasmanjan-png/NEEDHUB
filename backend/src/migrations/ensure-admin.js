/**
 * Ensure admin user exists in database on startup
 * Runs automatically when server starts
 */

const User = require('../models/User');

async function ensureAdminExists() {
  try {
    const admin = await User.findOne({ email: 'soumya@admin.in' });
    
    if (admin) {
      console.log('✓ Admin user already exists');
      return true;
    }
    
    console.log('Creating admin user...');
    const newAdmin = await User.create({
      name: 'Soumya Admin',
      email: 'soumya@admin.in',
      phone: '+919876543210',
      password: 'soumya123',
      role: 'admin',
      authProvider: 'password',
      emailVerified: true,
      isActive: true,
      isSeedData: true,
      address: {
        city: 'Bhubaneswar',
        district: 'Khordha',
        state: 'Odisha',
        pinCode: '751001',
      },
    });
    
    console.log('✓ Admin user created: ' + newAdmin.email);
    return true;
  } catch (error) {
    console.error('Error ensuring admin exists:', error.message);
    return false;
  }
}

module.exports = ensureAdminExists;
