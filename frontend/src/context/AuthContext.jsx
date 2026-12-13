import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore, DEMO } from '../services/api.js';

const Ctx = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); const [booting, setBooting] = useState(true);
  useEffect(() => { (async () => {
    if (DEMO ? sessionStorage.getItem('wp_demo_uid') : tokenStore.get()) { try { setUser(await api.me()); } catch { tokenStore.clear(); } }
    setBooting(false);
  })(); }, []);
  const login = useCallback(async (email, password, remember = true) => { const r = await api.login(email, password); tokenStore.set(r.token, remember); setUser(r.user); return r.user; }, []);
  const register = useCallback(async (v) => { const r = await api.register(v); tokenStore.set(r.token, true); setUser(r.user); return r.user; }, []);
  const logout = useCallback(() => { tokenStore.clear(); sessionStorage.removeItem('wp_demo_uid'); sessionStorage.removeItem('wp_loc'); setUser(null); }, []);
  const updateProfile = useCallback(async (v) => setUser(await api.updateProfile(v)), []);
  const value = useMemo(() => ({ user, booting, login, register, logout, updateProfile }), [user, booting, login, register, logout, updateProfile]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
