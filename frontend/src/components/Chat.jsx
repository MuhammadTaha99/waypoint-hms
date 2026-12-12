import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Headset, MessageCircle, Send, X } from 'lucide-react';

// Demo FAQ bot: keyword matching over hotel questions. Swap `reply()` for a live-chat / AI service later.
const FAQ = [
  { q: 'What are check-in and check-out times?', k: ['check in', 'checkin', 'check-in', 'check out', 'checkout', 'check-out', 'arrival time', 'timing of room'], a: 'Check-in starts at 2:00 PM and check-out is by 12:00 noon. Need it earlier or later? Ask the front desk. Late check-out is subject to availability.' },
  { q: 'How do I book a room?', k: ['book', 'reserve', 'reservation', 'how to'], a: 'Search a city and dates on the home page, pick a hotel and room type, then tap Reserve. You can add amenities and choose how to pay. A confirmation email arrives instantly.' },
  { q: 'What is your cancellation policy?', k: ['cancel', 'refund', 'cancellation'], a: 'Cancel free of charge up to 48 hours before arrival from My bookings. After that, the first night may be charged. Refunds go back to your original payment method.' },
  { q: 'Which payment methods do you accept?', k: ['pay', 'payment', 'card', 'easypaisa', 'jazzcash', 'cash'], a: 'You can pay at the hotel (cash or card), or online by debit/credit card, Easypaisa or JazzCash. Offers and promo codes apply at booking. Amenities, food and extras all appear on one bill.' },
  { q: 'Are amenities added to my room bill?', k: ['bill', 'invoice', 'amenity bill', 'charges', 'extra charge', 'add to bill'], a: 'Yes. Pool, gym, game zone and kids area bookings made during your stay are added to your room bill automatically, and so are room-service orders. View it any time in My bookings → View bill.' },
  { q: 'What time is the swimming pool open?', k: ['pool', 'swim'], a: 'The heated rooftop pool is open 7:00 AM to 10:00 PM. Entry is Rs 2,500 per person for a booked slot. Please shower before entering; children under 12 need an adult.' },
  { q: 'Do you have a gym?', k: ['gym', 'fitness', 'workout', 'trainer'], a: 'Yes, our gym is open 5:00 AM to 11:00 PM with cardio, free weights and personal trainers on request. A slot costs Rs 1,500 per person. Sports shoes are required.' },
  { q: 'What is in the Game Zone?', k: ['game', 'snooker', 'arcade', 'ps5', 'playstation', 'vr', 'air hockey'], a: 'Snooker, air hockey, PlayStation 5, VR gaming and arcade machines, open 12:00 PM to 11:30 PM. Book a slot from the Amenities page (Rs 2,000 per person).' },
  { q: 'Is there a kids play area?', k: ['kid', 'child', 'children', 'baby', 'family'], a: 'Yes. Our supervised Kids Play Area is open 9:00 AM to 8:00 PM for ages 3 to 12 (Rs 1,000 per child). Extra beds and baby cots are free on request.' },
  { q: 'What are the restaurant timings?', k: ['restaurant', 'food', 'dinner', 'lunch', 'breakfast', 'menu', 'cafe', 'eat'], a: 'Every hotel has a restaurant (7:00 AM to midnight) and a cafe (8:00 AM to midnight), and room service runs 24 hours. In the Guest panel pick any hotel, view its menu, order or reserve a table.' },
  { q: 'Is breakfast included?', k: ['breakfast included', 'complimentary breakfast', 'morning meal'], a: 'Breakfast is included in the Family Fun and Signature Escape packages. For other rooms it can be added at the restaurant (from Rs 1,450).' },
  { q: 'Do you offer airport pickup?', k: ['airport', 'pickup', 'transport', 'taxi', 'transfer', 'car'], a: 'Yes. Request transport from Guest panel → Request services, and the front desk will arrange a car and confirm the fare. Please share your flight time.' },
  { q: 'Is Wi-Fi and parking free?', k: ['wifi', 'wi-fi', 'internet', 'parking'], a: 'High-speed Wi-Fi and secure parking are complimentary for all guests.' },
  { q: 'Do you allow pets?', k: ['pet', 'dog', 'cat'], a: 'Sorry, pets are not allowed, except certified service animals. Please tell us in advance if you travel with one.' },
  { q: 'I forgot my password', k: ['password', 'forgot', 'reset', 'login', 'sign in', 'cant login'], a: 'On the sign-in page tap "Forgot password?", enter your email and we will send a reset link that is valid for 30 minutes. Check your spam folder too.' },
  { q: 'Where is my confirmation email?', k: ['email', 'confirmation', 'not received', "didn't get"], a: 'Confirmations are sent right after booking to the email on your account. Check spam, or open My bookings to view and print your booking any time.' },
  { q: 'Can I get an extra bed or late check-out?', k: ['extra bed', 'late', 'early check', 'extend'], a: 'Extra beds are available on request (subject to room type). Late check-out until 4 PM can be arranged at the front desk, usually for a half-day charge.' },
  { q: 'How do I contact the hotel?', k: ['contact', 'phone', 'call', 'number', 'human', 'agent', 'support', 'help'], a: 'Our front desk is available 24/7 at +92 21 111 000 000 or support@waypoint.pk. In this demo chat I can answer common questions instantly.' },
];
const SUGGEST = [0, 1, 2, 3, 4, 5, 7, 8, 10, 13];
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');
function reply(text) {
  const t = ` ${norm(text)} `; let best = null, score = 0;
  FAQ.forEach((f) => { const sc = f.k.reduce((n, k) => n + (t.includes(` ${k} `) || t.includes(k) ? k.length : 0), 0); if (sc > score) { score = sc; best = f; } });
  if (/^\s*(hi|hello|salam|assalam|hey)/.test(t.trim())) return 'Assalam o Alaikum! 👋 How can I help you today? Pick a question below or type your own.';
  if (/thank|shukria/.test(t)) return "You're most welcome! Is there anything else I can help with?";
  return best ? best.a : "I'm not sure about that one. Try the quick questions below, or call our front desk 24/7 at +92 21 111 000 000.";
}

export default function Chat() {
  const [open, setOpen] = useState(false); const [typing, setTyping] = useState(false); const [text, setText] = useState('');
  const [msgs, setMsgs] = useState([{ me: false, t: 'Assalam o Alaikum! 👋 I\'m the Waypoint assistant. Ask me about rooms, amenities, payments or policies.' }]); const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, typing, open]);
  const send = (q, a) => { if (!q.trim() || typing) return; setMsgs((m) => [...m, { me: true, t: q }]); setText(''); setTyping(true); setTimeout(() => { setMsgs((m) => [...m, { me: false, t: a ?? reply(q) }]); setTyping(false); }, 650); };
  return (
    <>
      <AnimatePresence>{open && <motion.div className="chat" initial={{ opacity: 0, y: 30, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: .95 }} role="dialog" aria-label="Chat support">
        <header><Headset size={22} /><div className="grow"><b>Waypoint Support</b><div style={{ fontSize: '.75rem', opacity: .75 }}>● Online · replies instantly</div></div><button className="btn sm ghost" style={{ color: '#fff' }} onClick={() => setOpen(false)} aria-label="Close chat"><X size={18} /></button></header>
        <div className="msgs">{msgs.map((m, i) => <div key={i} className={`bub ${m.me ? 'me' : 'bot'}`}>{m.t}</div>)}{typing && <div className="bub bot dots"><i /><i /><i /></div>}<div ref={end} /></div>
        <div className="qchips">{SUGGEST.map((i) => <button key={i} onClick={() => send(FAQ[i].q, FAQ[i].a)}>{FAQ[i].q}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); send(text.slice(0, 300)); }}><input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" aria-label="Message" /><button className="btn primary sm" aria-label="Send"><Send size={16} /></button></form>
      </motion.div>}</AnimatePresence>
      <button className="chatfab" onClick={() => setOpen(!open)} aria-label="Chat support">{open ? <X size={24} /> : <MessageCircle size={26} />}</button>
    </>
  );
}
