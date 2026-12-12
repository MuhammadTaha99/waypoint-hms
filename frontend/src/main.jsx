import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { HotelProvider } from './context/HotelContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { DEMO } from './services/api.js';
import './styles/app.css';
import { applyTheme, getTheme } from './utils/theme.js';

// If the browser blocks storage (private mode / sandboxed preview), fall back to memory so nothing crashes.
['localStorage', 'sessionStorage'].forEach((k) => {
  try { window[k].getItem('x'); } catch {
    const mem = {}; Object.defineProperty(window, k, { value: { getItem: (a) => (a in mem ? mem[a] : null), setItem: (a, v) => { mem[a] = String(v); }, removeItem: (a) => { delete mem[a]; } } });
  }
});

// The hosted preview has no real URLs, so demo mode keeps routing in memory.
applyTheme(getTheme());

const Router = DEMO ? MemoryRouter : BrowserRouter;
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router><MotionConfig reducedMotion="user"><ToastProvider><AuthProvider><HotelProvider><App /></HotelProvider></AuthProvider></ToastProvider></MotionConfig></Router>
  </React.StrictMode>
);
