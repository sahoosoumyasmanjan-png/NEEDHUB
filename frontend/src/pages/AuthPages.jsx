import { useCallback, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BriefcaseBusiness, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api';
import useAuth from '../context/useAuth';
import CustomerOAuthButtons from '../components/common/CustomerOAuthButtons';
import ProviderRegistrationForm from './ProviderRegistrationPage';
import EmailOtpVerify from '../components/auth/EmailOtpVerify';

function getAuthErrorMessage(error) {
  if (!error.response) {
    return error.code === 'ERR_NETWORK' || error.request
      ? 'Cannot connect to server. Please try again later.'
      : error.message || 'Unable to continue';
  }

  if (error.response.status === 401) return 'Incorrect email or password.';
  if (error.response.status === 503 && error.response.data?.message === 'Database connection problem') {
    return 'Database connection problem. Please try again later.';
  }
  if (error.response.status >= 500) return 'Something went wrong. Please try again later.';
  return error.response.data?.message || 'Unable to continue';
}

function getDashboardPath(role) {
  return role === 'admin' ? '/admin' : `/dashboard/${role}`;
}

function getAdminRedirectTarget(state) {
  const requested = state?.from;
  if (typeof requested === 'string' && requested.startsWith('/admin') && !requested.startsWith('/admin/login')) {
    return requested;
  }
  return '/admin';
}

export function AuthPage({ mode, expectedRole }) {
  const { register, login, adminLogin, logout, user, loading, logoutPending } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '', termsAccepted: false });
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState(expectedRole || 'customer');
  const [submitting, setSubmitting] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [pendingOtpEmail, setPendingOtpEmail] = useState(''); // non-empty = show OTP modal
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminLogin = mode === 'login' && expectedRole === 'admin';
  const completeOAuthSignIn = useCallback(() => navigate('/dashboard/customer'), [navigate]);

  if (loading || logoutPending) {
    return (
      <div className="loading page-shell" role="status" aria-live="polite">
        {logoutPending ? 'Signing out…' : 'Checking your session…'}
      </div>
    );
  }

  // On /admin/login: only auto-redirect if the active session is already an admin.
  // Allow existing customer/provider sessions to stay on /admin/login so they can safely sign out & switch.
  if (user && isAdminLogin && user.role === 'admin') {
    return <Navigate to={getAdminRedirectTarget(location.state)} replace />;
  }
  if (user && !isAdminLogin) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  const hasNonAdminSession = Boolean(isAdminLogin && user && user.role !== 'admin');

  const handleSwitchAccount = async () => {
    setSwitchingAccount(true);
    try {
      await logout();
      toast.success('Signed out. You can now sign in as an administrator.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Previous session cleared locally.');
    } finally {
      setSwitchingAccount(false);
    }
  };

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));
  const submitCustomerForm = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'register') {
        if (form.password !== form.confirmPassword) throw new Error('Passwords do not match');
        if (!form.termsAccepted) throw new Error('Please accept the terms');
        await register({ ...form, role: 'customer' });
        // Show OTP verification modal before navigating
        setPendingOtpEmail(form.email.trim().toLowerCase());
        toast.success('Account created — please verify your email');
      } else if (isAdminLogin) {
        const account = await adminLogin(form.email, form.password);
        if (account.role !== 'admin') {
          await logout();
          toast.error('This sign-in page is for administrators only.');
          return;
        }
        toast.success('Welcome back, Administrator');
        navigate(getAdminRedirectTarget(location.state), { replace: true });
      } else {
        const account = await login(form.email, form.password, role);
        toast.success('Welcome back');
        navigate(getDashboardPath(account.role));
      }
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={`auth-page${mode === 'register' ? ' auth-registration-page' : ''}`}>
      {/* OTP verification overlay — rendered on top of the existing page */}
      {pendingOtpEmail && (
        <EmailOtpVerify
          email={pendingOtpEmail}
          onVerified={() => { setPendingOtpEmail(''); navigate(`/dashboard/${user?.role || 'customer'}`); }}
          onClose={() => { setPendingOtpEmail(''); navigate(`/dashboard/${user?.role || 'customer'}`); }}
        />
      )}
      <Link className="brand auth-brand" to="/"><span>NEED</span>HUB</Link>
      <section className={`auth-card${mode === 'register' && role === 'provider' ? ' provider-registration-card' : mode === 'register' ? ' auth-customer-registration-card' : ''}`}>
        <h1>{isAdminLogin ? 'Admin sign in' : mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>{isAdminLogin
          ? 'Sign in with your NEEDHUB administrator credentials.'
          : mode === 'login'
            ? 'Sign in to manage your NEEDHUB services.'
            : role === 'provider'
              ? 'Create your account now. Complete your professional profile and verification from your dashboard.'
              : 'Create a customer account to book trusted local services.'}</p>
        {hasNonAdminSession && (
          <div
            role="status"
            style={{
              marginBottom: 16,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid #f2d59a',
              background: '#fffaf0',
              color: '#7a5410',
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            <strong>Signed in as {user.role}:</strong> {user.name} ({user.email}). Signing in here will safely sign out this session first.
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              <button
                type="button"
                className="btn btn-soft"
                style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}
                disabled={switchingAccount || submitting}
                onClick={handleSwitchAccount}
              >
                {switchingAccount ? 'Signing out…' : 'Sign out now'}
              </button>
              <Link
                to={getDashboardPath(user.role)}
                style={{ alignSelf: 'center', fontSize: 12, fontWeight: 700, color: '#3158d7' }}
              >
                Return to {user.role} dashboard
              </Link>
            </div>
          </div>
        )}
        {!isAdminLogin && (
          <div className="auth-role-selector" role="group" aria-label="Choose account type">
            <button type="button" className={role === 'customer' ? 'active' : ''} aria-pressed={role === 'customer'} disabled={submitting} onClick={() => setRole('customer')}>
              <UserRound aria-hidden="true" /> Customer
            </button>
            <button type="button" className={role === 'provider' ? 'active' : ''} aria-pressed={role === 'provider'} disabled={submitting} onClick={() => setRole('provider')}>
              <BriefcaseBusiness aria-hidden="true" /> Service Provider
            </button>
          </div>
        )}
        {mode === 'register' && role === 'provider'
          ? <ProviderRegistrationForm onSubmittingChange={setSubmitting} />
          : (
            <form className="auth-role-panel" key={`${mode}-${role}`} onSubmit={submitCustomerForm}>
              {mode === 'register' && <label htmlFor="customer-name">Full name<input id="customer-name" name="name" autoComplete="name" value={form.name} onChange={update} required /></label>}
              <label htmlFor="auth-email">{mode === 'login' ? 'Email or phone number' : 'Email address'}<input id="auth-email" type={mode === 'login' ? 'text' : 'email'} name="email" autoComplete={mode === 'login' ? 'username' : 'email'} value={form.email} onChange={update} required /></label>
              {mode === 'register' && <label htmlFor="customer-phone">Phone number<input id="customer-phone" type="tel" name="phone" autoComplete="tel" value={form.phone} onChange={update} required /></label>}
              <label htmlFor="auth-password">Password<div className="password-field"><input id="auth-password" type={showPassword ? 'text' : 'password'} name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={update} minLength={8} required /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
              {mode === 'register' && (
                <>
                  <label htmlFor="auth-confirm-password">Confirm password<input id="auth-confirm-password" type="password" name="confirmPassword" autoComplete="new-password" value={form.confirmPassword} onChange={update} minLength={8} required /></label>
                  <label className="checkbox"><input type="checkbox" name="termsAccepted" checked={form.termsAccepted} onChange={update} required /> I agree to the NEEDHUB Terms &amp; Conditions.</label>
                </>
              )}
              {mode === 'login' && <div className="auth-options"><Link to="/forgot-password">Forgot password?</Link></div>}
              <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
              {!isAdminLogin && role === 'customer' && <CustomerOAuthButtons onAuthenticated={completeOAuthSignIn} />}
              <small className="auth-switch">{isAdminLogin
                ? <Link to="/login">Back to customer / provider login</Link>
                : mode === 'login'
                  ? <>New to NEEDHUB? <Link to={role === 'provider' ? '/provider/register' : '/register'}>Create account</Link> · <Link to="/admin/login" state={location.state}>Admin sign in</Link></>
                  : <>Already have an account? <Link to={role === 'provider' ? '/provider/login' : '/customer/login'}>Sign in</Link></>}</small>
            </form>
          )}
      </section>
    </main>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setResetToken(data.resetToken || '');
      toast.success(data.message || 'If that account exists, a reset link has been sent');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to request password reset');
    }
  };
  return (
    <main className="auth-page">
      <Link className="brand auth-brand" to="/"><span>NEED</span>HUB</Link>
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Reset your password</h1>
        <p>Enter your account email. We will send reset instructions if the account exists.</p>
        <label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <button className="btn btn-primary auth-submit">Send reset link</button>
        {resetToken && <div className="reset-dev-token"><strong>Development reset token:</strong><Link to={`/reset-password?token=${resetToken}`}>Open reset form</Link></div>}
        <small className="auth-switch"><Link to="/login">Back to sign in</Link></small>
      </form>
    </main>
  );
}

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const navigate = useNavigate();
  const token = new URLSearchParams(window.location.search).get('token');
  const submit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) return toast.error('Passwords do not match');
    try {
      await api.post('/auth/reset-password', { token, password });
      toast.success('Password reset successful');
      navigate('/login');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to reset password');
    }
  };
  return (
    <main className="auth-page">
      <Link className="brand auth-brand" to="/"><span>NEED</span>HUB</Link>
      <form className="auth-card" onSubmit={submit}>
        <h1>Choose a new password</h1>
        <p>Your reset link is valid for 30 minutes.</p>
        <label>New password<input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <label>Confirm password<input type="password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
        <button className="btn btn-primary auth-submit" disabled={!token}>Reset password</button>
      </form>
    </main>
  );
}
