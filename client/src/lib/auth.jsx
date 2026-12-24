import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, company: null });

  const loadMe = useCallback(async () => {
    if (!localStorage.getItem('cw_token') && !sessionStorage.getItem('cw_token')) return setState({ loading: false, user: null, company: null });
    try {
      const { data } = await api.get('/auth/me');
      setState({ loading: false, user: data.user, company: data.company });
    } catch {
      localStorage.removeItem('cw_token'); sessionStorage.removeItem('cw_token');
      setState({ loading: false, user: null, company: null });
    }
  }, []);

  useEffect(() => { loadMe(); const h = () => loadMe(); window.addEventListener('cw:unverified', h); window.addEventListener('cw:verified', h); return () => { window.removeEventListener('cw:unverified', h); window.removeEventListener('cw:verified', h); }; }, [loadMe]);
  useEffect(() => {
    const onLogout = () => setState({ loading: false, user: null, company: null });
    window.addEventListener('cw:logout', onLogout);
    return () => window.removeEventListener('cw:logout', onLogout);
  }, []);

  // remember=true → 30-day token kept in localStorage; otherwise a 12h token that dies with the browser tab/session
  const adopt = (data, remember = false) => {
    try { if (localStorage.getItem('cw_company') !== data.company?.id) { localStorage.removeItem('cw_reg_compound'); localStorage.removeItem('cw_gs_collapsed'); } localStorage.setItem('cw_company', data.company?.id || ''); } catch { /* ignore */ }
    localStorage.removeItem('cw_token'); sessionStorage.removeItem('cw_token');
    (remember ? localStorage : sessionStorage).setItem('cw_token', data.token);
    setState({ loading: false, user: data.user, company: data.company });
  };
  const login = async (email, password, remember = false) => {
    let tz; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* ignore */ }
    const { data } = await api.post('/auth/login', { email, password, remember, tz });
    adopt(data, remember);
    return data;
  };
  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('cw_token'); sessionStorage.removeItem('cw_token');
    setState({ loading: false, user: null, company: null });
  };
  const can = useCallback((...keys) => {
    const perms = state.user?.permissions || [];
    return perms.includes('*') || keys.some((k) => perms.includes(k));
  }, [state.user]);

  const value = useMemo(() => ({ ...state, login, logout, adopt, can, refresh: loadMe, setCompany: (company) => setState((s) => ({ ...s, company })) }), [state, can, loadMe]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
