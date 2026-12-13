import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { AskProvider } from './components/Ask.jsx';
import PanelLayout, { DemoInbox } from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import { NAV, homeFor } from './pages/panels.jsx';
import Landing from './pages/Landing.jsx';
import HotelPage from './pages/HotelPage.jsx';
import Auth from './pages/Auth.jsx';
import { Splash } from './components/Brand.jsx';
import { useHotels } from './context/HotelContext.jsx';
import { useToast } from './context/ToastContext.jsx';

function Panel() {
  const { user, booting } = useAuth();
  if (booting) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  const nav = NAV[user.role];
  return (
    <Routes>
      <Route element={<PanelLayout nav={nav} />}>
        {nav.map((n) => <Route key={n.path} path={n.path} element={n.el} />)}
        <Route path="*" element={<Navigate to={homeFor(user.role)} replace />} />
      </Route>
    </Routes>
  );
}

let splashShown = false; // once per page load, not on every route change
export default function App() {
  const { loading } = useHotels(); const { user, booting, logout } = useAuth(); const nav = useNavigate(); const toast = useToast(); const [splash, setSplash] = useState(!splashShown);
  useEffect(() => { const f = () => { logout(); toast('Your session has ended. Please sign in again.', 'bad'); nav('/login', { replace: true }); }; window.addEventListener('wp-unauth', f); return () => window.removeEventListener('wp-unauth', f); }, [logout, nav, toast]);
  // Ask a guest for location as soon as their account opens (the browser shows its own Allow / Never allow popup).
  useEffect(() => {
    if (splash || user?.role !== 'guest' || !navigator.geolocation || sessionStorage.getItem('wp_loc')) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => sessionStorage.setItem('wp_loc', JSON.stringify({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy })),
      () => {},
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [splash, user?.role]);
  return (
    <AskProvider>
      {splash && <Splash ready={!loading && !booting} onDone={() => { splashShown = true; setSplash(false); }} />}
      <DemoInbox />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/hotel/:id" element={<HotelPage />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/forgot-password" element={<Auth mode="forgot" />} />
        <Route path="/reset-password/:token" element={<Auth mode="reset" />} />
        <Route path="/app/*" element={<Panel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AskProvider>
  );
}