import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
const Ctx = createContext(null);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = '') => { const id = Math.random(); setItems((a) => [...a, { id, message, tone }]); setTimeout(() => setItems((a) => a.filter((x) => x.id !== id)), 4500); }, []);
  return (
    <Ctx.Provider value={push}>{children}
      <div className="toasts" aria-live="polite"><AnimatePresence>{items.map((t) => <motion.div key={t.id} className={`toast ${t.tone}`} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}>{t.message}</motion.div>)}</AnimatePresence></div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
