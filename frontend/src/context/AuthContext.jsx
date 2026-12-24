import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import api from '../api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [logoutPending, setLogoutPending] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const sessionVersionRef = useRef(0);

  useEffect(() => {
    const version = sessionVersionRef.current;
    localStorage.removeItem('needhub_token');
    api.get('/auth/me')
      .then(({ data }) => {
        if (sessionVersionRef.current !== version) return;
        setUser(data.data);
        setSessionError('');
      })
      .catch((error) => {
        if (sessionVersionRef.current !== version) return;
        setUser(null);
        if (error.response?.status !== 401) {
          setSessionError(error.response?.data?.message || 'Unable to confirm your session. Check the API connection and refresh.');
          console.error('Session restoration failed:', error);
        }
      })
      .finally(() => {
        if (sessionVersionRef.current === version) setLoading(false);
      });
  }, []);

  const login = async (email, password, role) => {
    sessionVersionRef.current += 1;
    const route = role ? `/auth/${role}/login` : '/auth/login';
    const { data } = await api.post(route, { identifier: email, password });
    localStorage.removeItem('needhub_token');
    setUser(data.data.user);
    setSessionError('');
    return data.data.user;
  };

  const adminLogin = async (email, password) => {
    sessionVersionRef.current += 1;
    // Safely clear any existing customer/provider session before starting an admin session
    if (user && user.role !== 'admin') {
      try {
        await api.post('/auth/logout');
      } finally {
        localStorage.removeItem('needhub_token');
        setUser(null);
      }
    }
    const { data } = await api.post('/auth/admin/login', { identifier: email, password });
    const account = data.data.user;
    if (account.role !== 'admin') {
      await api.post('/auth/logout').catch(() => {});
      localStorage.removeItem('needhub_token');
      setUser(null);
      const error = new Error('This sign-in page is for administrators only.');
      error.response = { status: 403, data: { message: 'This sign-in page is for administrators only.' } };
      throw error;
    }
    localStorage.removeItem('needhub_token');
    setUser(account);
    setSessionError('');
    return account;
  };

  const register = async (payload) => {
    sessionVersionRef.current += 1;
    const { data } = await api.post('/auth/register', payload);
    setUser(data.data.user);
    setSessionError('');
    return data.data.user;
  };

  const registerProvider = async (payload) => {
    sessionVersionRef.current += 1;
    const { data } = await api.post('/auth/provider/register', payload);
    setUser(data.data.user);
    setSessionError('');
    return data.data;
  };

  const oauthLogin = useCallback(async (provider, credential) => {
    sessionVersionRef.current += 1;
    const body = provider === 'google' ? { credential } : { accessToken: credential };
    const { data } = await api.post(`/auth/oauth/${provider}`, body);
    setUser(data.data.user);
    setSessionError('');
    return data.data.user;
  }, []);

  const logout = async () => {
    sessionVersionRef.current += 1;
    setLogoutPending(true);
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('needhub_token');
      setUser(null);
      setSessionError('');
      setLogoutPending(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, logoutPending, sessionError, login, adminLogin, register, registerProvider, oauthLogin, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
