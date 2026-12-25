# NEEDHUB Troubleshooting Guide

## Common Issues & Solutions

### "Authentication required" / "Session ID unknown" on Dashboard

**Symptoms:**
- Dashboard shows error message
- Console shows 401 Unauthorized errors
- `/api/auth/me` returns 401

**Solutions:**

1. **Clear Browser Cache & Storage**
   ```javascript
   // Open browser console and run:
   localStorage.clear()
   sessionStorage.clear()
   // Then refresh page (Ctrl+Shift+R)
   ```

2. **Check Token in Storage**
   ```javascript
   // In browser console:
   console.log(localStorage.getItem('needhub_auth_token'));
   // Should return a long JWT token starting with "eyJ"
   ```

3. **Verify Authorization Header Sent**
   - Open Network tab (F12)
   - Refresh dashboard
   - Check GET request to `/api/auth/me`
   - Should see `Authorization: Bearer eyJ...` in Request Headers

4. **Re-login**
   - Go to https://needhub-five.vercel.app/login
   - Enter credentials
   - Should redirect to dashboard

### Dashboard Route Shows 404 on Vercel

**Symptoms:**
- `/dashboard/customer` shows 404 error
- Other routes work fine

**Solution:**
- Clear browser cache (Ctrl+Shift+Delete)
- Hard refresh (Ctrl+Shift+R)
- If persists, verify `vercel.json` exists in `frontend/` folder

### "Network Error" When Logging In

**Symptoms:**
- Login form shows error
- Cannot submit credentials

**Solutions:**

1. **Check Backend Status**
   - Visit https://needhub-1-u87n.onrender.com/api/health
   - Should return: `{ "success": true, "status": "ok", "database": "connected" }`

2. **Check CORS Configuration**
   - Backend should have CORS_ORIGIN including frontend URL
   - Check `.env` file on backend:
     ```
     CORS_ORIGIN=https://needhub-five.vercel.app,http://localhost:5173
     ```

3. **Wait for Backend to Wake Up**
   - Render puts inactive apps to sleep
   - First request takes 30-60 seconds
   - Wait and try again

### Token Expired / Keeps Logging Out

**Symptom:**
- Keep getting logged out after few minutes
- Token error in console

**Solution:**
- Token lifespan is 7 days (from JWT_EXPIRES_IN)
- If session is shorter, check browser privacy settings
- Some browsers auto-clear localStorage in private mode

### Database Connection Error

**Symptoms:**
- Backend health shows: `"database": "disconnected"`
- Cannot register or login

**Solution:**
1. Check MongoDB Atlas connection string in `.env`
2. Verify IP whitelist allows Render (should be 0.0.0.0/0 or dynamic)
3. Restart Render backend: Push a commit to trigger redeploy
4. Contact Kiro if persists

### Cross-Origin Request Blocked Error

**Console Error:**
```
Access to XMLHttpRequest... has been blocked by CORS policy
```

**Solution:**
1. This is now fixed with token-based auth
2. If still seeing it:
   - Verify backend CORS_ORIGIN includes frontend domain
   - Verify Authorization header is being sent
   - Check Network tab for `Authorization: Bearer` header

## Verification Checklist

Before considering issue resolved:

- [ ] Can reach https://needhub-five.vercel.app
- [ ] All routes return 200 (/, /login, /register, /dashboard/*)
- [ ] Backend health check passes
- [ ] Can register new account
- [ ] Can login with credentials
- [ ] Token appears in localStorage
- [ ] Dashboard loads after login
- [ ] No 401/403 errors in console

## Network Request Examples

### Registration
```bash
POST https://needhub-1-u87n.onrender.com/api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "name": "User Name",
  "password": "Password@123",
  "phone": "+919876543210",
  "termsAccepted": true
}

Response:
{
  "success": true,
  "data": {
    "token": "eyJ...",
    "user": { "id": "...", "name": "...", "email": "..." }
  }
}
```

### Authentication Check
```bash
GET https://needhub-1-u87n.onrender.com/api/auth/me
Authorization: Bearer eyJ...

Response:
{
  "success": true,
  "data": {
    "id": "...",
    "name": "User Name",
    "email": "user@example.com",
    "role": "customer"
  }
}
```

### Login
```bash
POST https://needhub-1-u87n.onrender.com/api/auth/login
Content-Type: application/json

{
  "identifier": "user@example.com",
  "password": "Password@123"
}

Response:
{
  "success": true,
  "data": {
    "token": "eyJ...",
    "user": { ... }
  }
}
```

## Development vs Production Differences

### Local Development (npm run dev)
- Backend: `http://localhost:5000/api`
- Frontend: `http://localhost:5173`
- Uses relative API URLs (`/api`)
- Cookies work fine (same domain)

### Production (Vercel + Render)
- Backend: `https://needhub-1-u87n.onrender.com/api`
- Frontend: `https://needhub-five.vercel.app`
- Uses explicit backend URL
- Uses Authorization header (cookies blocked cross-domain)
- Token stored in localStorage

## Performance Tips

1. **Render Backend Cold Start**
   - First request takes 30-60 seconds
   - This is normal, subsequent requests are fast
   - Avoid refreshing repeatedly

2. **Vercel CDN**
   - Frontend loads instantly after first request
   - Assets cached globally
   - Should have <100ms response time

3. **MongoDB Atlas**
   - Database queries should be <100ms
   - Indexes are optimized
   - Connection pooling enabled

## Logs & Debugging

### Check Vercel Deployment
1. Go to https://vercel.com
2. Select NEEDHUB project
3. View deployments and logs

### Check Render Backend
1. Go to https://render.com
2. Select NEEDHUB backend service
3. View logs in service dashboard

### Local Testing
```bash
# Frontend
cd frontend
npm run dev
# Visits http://localhost:5173

# Backend (if running locally)
cd backend
npm run dev
# Runs on http://localhost:5000
```

## Emergency Fixes

### Full Logout & Re-Login
```javascript
// In browser console:
localStorage.clear();
sessionStorage.clear();
window.location.href = '/login';
```

### Force Refresh Production
```bash
# From your local machine:
cd NEEDHUB-main
git add .
git commit -m "Trigger redeploy"
git push origin main
# Vercel and Render will automatically redeploy
```

### Monitor Health Status
```bash
# Check backend
curl https://needhub-1-u87n.onrender.com/api/health

# Should return:
# {"success":true,"status":"ok","database":"connected",...}
```

## Support Contacts

- **Frontend Issues**: Check Vercel dashboard
- **Backend Issues**: Check Render dashboard
- **Database Issues**: Check MongoDB Atlas dashboard
- **Code Issues**: Check GitHub commits and diffs
