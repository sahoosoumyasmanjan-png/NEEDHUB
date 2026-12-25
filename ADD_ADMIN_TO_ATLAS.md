# How to Add Admin User to MongoDB Atlas (For Production)

## Problem
The admin user `soumya@admin.in` with password `soumya123` was created in your LOCAL MongoDB, but Render's backend is connected to MongoDB Atlas (the cloud database), which is a different database instance.

## Solution

### Option 1: Use MongoDB Atlas Web Interface (Easiest)

1. Go to https://cloud.mongodb.com/
2. Login to your account
3. Select your cluster: `ac-w1xe0bh`
4. Click "Collections" or "Browse Collections"
5. Navigate to: `NeedHubAI` > `users`
6. Click "Insert Document"
7. Paste this JSON:

```json
{
  "name": "Soumya Admin",
  "email": "soumya@admin.in",
  "phone": "+919876543210",
  "password": "$2a$12$YOUR_BCRYPT_HASH_HERE",
  "role": "admin",
  "authProvider": "password",
  "profileImage": "",
  "address": {
    "street": "",
    "locality": "",
    "city": "Bhubaneswar",
    "district": "Khordha",
    "state": "Odisha",
    "pinCode": "751001"
  },
  "emailVerified": true,
  "isActive": true,
  "isSeedData": true,
  "createdAt": new Date(),
  "updatedAt": new Date()
}
```

**BUT** - you need the bcrypt hash of password "soumya123". See Option 2 for that.

### Option 2: Generate Bcrypt Hash and Insert via Atlas CLI

1. Open a terminal on your local machine
2. Run this Node.js command to generate the bcrypt hash:

```bash
node -e "
const bcrypt = require('bcryptjs');
(async () => {
  const hash = await bcrypt.hash('soumya123', 12);
  console.log('Bcrypt hash of soumya123:');
  console.log(hash);
})();
"
```

3. This will output a hash like: `$2a$12$...`
4. Copy this hash
5. Use it in the MongoDB Atlas document from Option 1

### Option 3: Push Code to Render (Auto-Create on Deploy)

Create a migration script that runs on deployment:

1. Add to `backend/src/index.js` (before starting server):

```javascript
// Auto-create admin on startup
const ensureAdminExists = async () => {
  const admin = await User.findOne({ email: 'soumya@admin.in' });
  if (!admin) {
    console.log('Creating admin user...');
    await User.create({
      name: 'Soumya Admin',
      email: 'soumya@admin.in',
      phone: '+919876543210',
      password: 'soumya123', // Will be hashed by pre-save hook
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
    console.log('Admin created: soumya@admin.in');
  }
};

// Before starting server
await ensureAdminExists();
```

2. Push to GitHub
3. Render auto-redeploys and creates the admin

### Option 4: Direct MongoDB Connection (If you have internet)

```bash
# Install mongosh if not already installed
npm install -g mongosh

# Connect to your cluster
mongosh "mongodb+srv://ac-w1xe0bh:gWNrN6JEYjYM3qHy@ac-w1xe0bh.rr5pzjl.mongodb.net/NeedHubAI"

# Then run in mongosh:
db.users.insertOne({
  name: "Soumya Admin",
  email: "soumya@admin.in",
  phone: "+919876543210",
  password: "$2a$12$YOUR_BCRYPT_HASH",  // Replace with actual hash
  role: "admin",
  authProvider: "password",
  emailVerified: true,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date()
})
```

## Recommended: Option 2 (Easiest & Safest)

1. Run Node.js command to get bcrypt hash
2. Go to MongoDB Atlas web interface
3. Insert the document with the hash
4. Test login

## Verification

After adding the admin:

```bash
# Test login
curl -X POST https://needhub-1-u87n.onrender.com/api/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "soumya@admin.in",
    "password": "soumya123"
  }'

# Should return 200 with token and user data
```

## Why This Happened

- Local `.env` connects to `mongodb://127.0.0.1:27017/NeedHubAI` (your computer's MongoDB)
- Production `.env.production` should connect to MongoDB Atlas (cloud)
- Render uses environment variables from its dashboard, not from `.env` files
- Admin user was created in local MongoDB, not in Atlas
- Render's backend connects to Atlas, so it can't find the admin user

## Next: Fix Render Environment Variables

After adding admin to Atlas, verify Render has correct environment variables:

1. Go to https://render.com
2. Select NEEDHUB backend service
3. Go to "Environment" tab
4. Verify `MONGODB_URI` is set to:
   ```
   mongodb+srv://ac-w1xe0bh:gWNrN6JEYjYM3qHy@ac-w1xe0bh.rr5pzjl.mongodb.net/NeedHubAI?retryWrites=true&w=majority
   ```
5. Verify `CORS_ORIGIN` includes:
   ```
   https://needhub-five.vercel.app,http://localhost:5173
   ```
6. Save changes - Render will auto-redeploy

## Admin User Details

```
Email:    soumya@admin.in
Password: soumya123
Role:     admin
```

After setup, login at: https://needhub-five.vercel.app/admin
