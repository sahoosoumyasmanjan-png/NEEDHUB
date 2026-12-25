# NEEDHUB Admin Setup

## Admin User Created

**Status**: ✅ Created in MongoDB

### Admin Credentials

```
Email:    soumya@admin.in
Password: soumya123
Role:     admin
Name:     Soumya Admin
ID:       6b2ea2af7f925c2da90728a8
```

### Admin User Details

- **Email**: soumya@admin.in
- **Password**: soumya123
- **Name**: Soumya Admin
- **Phone**: +919876543210
- **Role**: admin
- **Status**: Active
- **Email Verified**: Yes
- **Created At**: MongoDB

### How to Login

1. Go to: https://needhub-five.vercel.app/admin
2. Enter Email: `soumya@admin.in`
3. Enter Password: `soumya123`
4. Click Login

### Admin Functions Available

Once logged in as admin, you can:
- ✓ View all users (customers, providers, admins)
- ✓ View all service providers
- ✓ View service categories
- ✓ Manage complaints and reports
- ✓ View all transactions
- ✓ Manage system settings
- ✓ View dashboards and analytics

### Database Verification

The admin user has been verified in MongoDB:

```bash
# To verify locally:
cd backend
node -e "
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const admin = await User.findOne({ email: 'soumya@admin.in' }).select('+password');
  console.log('Email:', admin.email);
  console.log('Role:', admin.role);
  console.log('Password Match:', await admin.comparePassword('soumya123'));
  await mongoose.disconnect();
})();
"
```

Expected Output:
```
Email: soumya@admin.in
Role: admin
Password Match: true
```

### Creating Additional Admins

To create more admin users, run the script:

```bash
cd backend
node scripts/create-admin.js
```

Then modify the script to change:
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `ADMIN_NAME`

Or to reset password for existing admin:

```bash
cd backend
node scripts/create-admin.js --reset-password
```

### Troubleshooting

#### "Incorrect email or password" on login

1. **Clear browser storage**
   ```javascript
   localStorage.clear();
   sessionStorage.clear();
   ```

2. **Verify admin exists in database**
   ```bash
   cd backend
   node -e "
   require('dotenv').config();
   const mongoose = require('mongoose');
   const User = require('./src/models/User');
   (async () => {
     await mongoose.connect(process.env.MONGODB_URI);
     const admin = await User.findOne({ email: 'soumya@admin.in' });
     console.log('Admin found:', !!admin);
     await mongoose.disconnect();
   })();
   "
   ```

3. **Verify password hash**
   ```bash
   cd backend
   node scripts/create-admin.js --reset-password
   ```

#### "Authentication required" after login

If you see this after successfully logging in, the token-based auth system might have an issue:

1. Check browser console for errors
2. Verify Authorization header is being sent (Network tab → Headers)
3. Check backend logs: https://render.com (check service dashboard)

### Admin Dashboard Features

The admin dashboard includes:

**Dashboard Tab**
- System statistics
- User counts
- Recent activities
- System health

**Users Tab**
- List all users
- Filter by role (customer, provider, admin)
- View user details
- Manage user status
- View user activity

**Providers Tab**
- List all service providers
- View provider details
- Verify/approve providers
- Check provider documents

**Complaints Tab**
- View all complaints
- Filter by status
- Resolve complaints
- Track complaint history

**Analytics Tab**
- Revenue statistics
- User growth charts
- Service category analysis
- Payment reports

**Settings Tab**
- System configuration
- Email settings
- Payment settings
- API keys management

### Security Notes

- ✓ Admin password is bcrypt hashed in database
- ✓ Token-based auth using JWT (7-day expiration)
- ✓ Email verification required
- ✓ IP-based access logs recommended

### Admin List

Current admin users in database:
1. admin@needhub.com (System Admin)
2. admin@gmail.com (System Admin)
3. soumya@admin.in (Soumya Admin) ← NEW

### Commands Reference

```bash
# Create admin user
node backend/scripts/create-admin.js

# Reset admin password
node backend/scripts/create-admin.js --reset-password

# List all admins from database
mongosh "mongodb+srv://..." --eval "
db.users.find({ role: 'admin' }).pretty()
"

# Get specific admin details
mongosh "mongodb+srv://..." --eval "
db.users.findOne({ email: 'soumya@admin.in' })
"
```

### Next Steps

1. ✓ Admin user created
2. ✓ Password verified in MongoDB
3. → Test login at https://needhub-five.vercel.app/admin
4. → Verify all admin functions work
5. → Check backend logs if issues

---

**Last Updated**: December 25, 2026  
**Status**: Admin User Ready ✅
