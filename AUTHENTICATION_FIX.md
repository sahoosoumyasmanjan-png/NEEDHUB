# Authentication Fix - Cross-Domain Issue Resolution

## Problem
Dashboard showed "Authentication required" and "Session ID unknown" errors because:
1. Frontend (Vercel) and Backend (Render) are on different domains
2. Browser blocks cookies from being sent across different domains automatically
3. Backend was only checking for token in cookies, not Authorization header
4. Frontend was not storing or sending the token properly

## Solution

### 1. Frontend Changes (`frontend/src/api.js`)
- Auto-detect backend URL in production
- Use `https://needhub-1-u87n.onrender.com/api` when on Vercel domain
- Fallback to relative `/api` for local development

### 2. Frontend Auth Context (`frontend/src/context/AuthContext.jsx`)
- Store JWT token in `localStorage` with key `needhub_auth_token`
- Set token in `Authorization` header for all requests: `Bearer <token>`
- Restore token from localStorage on app load
- Clear token on logout

### 3. Backend Auth Middleware (`backend/src/middleware/authMiddleware.js`)
- Accept token from two sources:
  1. `req.cookies.token` (for same-domain requests)
  2. `Authorization: Bearer <token>` header (for cross-domain requests)
- Try cookies first, then header

### 4. Backend Auth Endpoints
Updated these endpoints to return token in response:
- `POST /auth/register` - returns `{ token, user }`
- `POST /auth/login` - returns `{ token, user }`
- `POST /auth/provider/register` - returns `{ token, user, provider }`
- `POST /auth/oauth/:provider` - returns `{ token, user }`

## Files Modified
1. `frontend/src/api.js` - Backend URL detection
2. `frontend/src/context/AuthContext.jsx` - Token storage and header injection
3. `backend/src/middleware/authMiddleware.js` - Dual token source support
4. `backend/src/controllers/authController.js` - Return token in responses
5. `backend/src/validators/authValidator.js` - Extended phone validation to 20 chars

## How It Works Now

### Registration Flow
1. User fills registration form and submits
2. Frontend sends POST to `https://needhub-1-u87n.onrender.com/api/auth/register`
3. Backend creates user, generates JWT token
4. Response: `{ token: "eyJ...", user: {...} }`
5. Frontend stores token in localStorage
6. Frontend sets header for all future requests: `Authorization: Bearer eyJ...`

### Login Flow
1. User submits email/password
2. Frontend sends POST to backend
3. Backend verifies credentials, generates token
4. Response includes token
5. Frontend stores token and sets header

### Dashboard Access
1. Frontend loads `/dashboard/customer`
2. Calls `GET /auth/me` with header: `Authorization: Bearer <token>`
3. Backend reads token from Authorization header
4. Verifies token, returns user data
5. Dashboard loads successfully ✓

## Cross-Domain Cookies (Why Not Used)
Cookies set by `Render` domain cannot be automatically sent to `Vercel` domain requests due to browser security:
- Same-site policy blocks cross-origin cookies
- Requires explicit proxy or same domain setup
- Authorization header is simpler and more secure for SPAs

## Verification
Test the flow:
1. Register: `POST /api/auth/register` → get token
2. Auth: `GET /api/auth/me` with `Authorization: Bearer <token>` → 200 OK
3. Frontend: Navigate to `/dashboard/customer` → loads successfully
