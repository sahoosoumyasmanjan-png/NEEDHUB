#!/usr/bin/env node
/**
 * Script to create an admin user in MongoDB
 * Usage: node backend/scripts/create-admin.js
 */

require('dotenv').config({ path: '.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../src/models/User');

const ADMIN_EMAIL = 'soumya@admin.in';
const ADMIN_PASSWORD = 'soumya123';
const ADMIN_NAME = 'Soumya Admin';

async function createAdmin() {
  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: ADMIN_EMAIL });
    if (existingAdmin) {
      console.log(`✓ Admin user already exists: ${ADMIN_EMAIL}`);
      console.log(`  ID: ${existingAdmin._id}`);
      console.log(`  Role: ${existingAdmin.role}`);
      console.log(`  Name: ${existingAdmin.name}`);
      
      // Optionally update password
      const updatePassword = process.argv[2] === '--reset-password';
      if (updatePassword) {
        existingAdmin.password = ADMIN_PASSWORD;
        await existingAdmin.save();
        console.log('✓ Password reset successfully');
      }
      
      await mongoose.disconnect();
      process.exit(0);
    }

    // Hash password
    // Don't hash here - User model's pre-save hook will handle it
    // const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

    // Create admin user
    const admin = await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      phone: '+919876543210',
      password: ADMIN_PASSWORD,  // Raw password - will be hashed by pre-save hook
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

    console.log('✓ Admin user created successfully!');
    console.log('');
    console.log('Admin Details:');
    console.log('─'.repeat(50));
    console.log(`Email:    ${admin.email}`);
    console.log(`Password: ${ADMIN_PASSWORD}`);
    console.log(`Name:     ${admin.name}`);
    console.log(`Role:     ${admin.role}`);
    console.log(`ID:       ${admin._id}`);
    console.log('─'.repeat(50));
    console.log('');
    console.log('Login at: https://needhub-five.vercel.app/admin');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('✗ Error creating admin:', error.message);
    if (error.code === 11000) {
      console.error('  (Duplicate key error - email may already exist)');
    }
    await mongoose.disconnect();
    process.exit(1);
  }
}

createAdmin();
