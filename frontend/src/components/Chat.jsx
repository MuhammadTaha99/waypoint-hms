import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Headset, MessageCircle, Send, X } from 'lucide-react';

// Guest panel FAQ bot: keyword matching over hotel questions. Swap `reply()` for a live-chat / AI service later.
// Keep these answers in step with the booking, payment and cancellation rules in the backend.
const PHONE = '+92 21 111 000 000';
const EMAIL = 'concierge@waypointhotels.pk';
const FAQ = [
  { q: 'How do I book a room?', k: ['book', 'booking', 'reserve', 'reservation', 'book a room', 'room book', 'kamra'], a: 'Open "Book a room", choose a hotel, pick your dates and press Check availability. Select a room, confirm your dates, pay the 15% advance and you are booked. A confirmation email is sent to you.' },
  { q: 'How much do I pay when booking?', k: ['advance', 'deposit', 'how much do i pay', 'pay when booking', 'pay now', 'balance', 'remaining'], a: 'You pay 15% of the total bill online when you book. You can pay the remaining balance later from My bookings or at the hotel.' },
  { q: 'Which payment methods do you accept?', k: ['pay', 'payment', 'payment method', 'card', 'easypaisa', 'jazzcash', 'cash'], a: 'The online advance can be paid by debit/credit card, Easypaisa or JazzCash. For the balance, you can also ask to pay at the hotel.' },
  { q: 'What is your cancellation policy?', k: ['cancel', 'cancellation', 'cancel booking', 'cancel my booking'], a: 'Open My bookings and tap Cancel. Cancellation is free up to 48 hours before arrival. After that, the first night may be charged.' },
  { q: 'Can I get a refund?', k: ['refund', 'money back', 'paise wapas'], a: `For a refund of an amount you have already paid, please contact the front desk on ${PHONE} or ${EMAIL} with your booking code.` },
  { q: 'What are check-in and check-out times?', k: ['check in', 'checkin', 'check-in', 'check out', 'checkout', 'check-out', 'arrival time'], a: 'Check-in starts at 2:00 PM and check-out is by 12:00 noon.' },
  { q: 'What room types are available?', k: ['room type', 'standard', 'deluxe', 'executive', 'suite', 'presidential', 'capacity'], a: 'Standard (2 guests), Deluxe (4), Executive (5), Suite (6) and Presidential Suite (10). Availability is shown on each hotel page after you choose dates.' },
  { q: 'What are the room rates?', k: ['price', 'price of', 'rate', 'rates', 'cost', 'rent', 'kitna', 'kiraya', 'tariff'], a: 'Rates depend on the city, hotel and room type. Open a hotel from "Book a room" to see the current price per night.' },
  { q: 'Are there any discounts?', k: ['discount', 'offer', 'promo', 'promo code', 'coupon', 'deal'], a: 'Yes. Some offers apply automatically, for example on longer or early bookings, and you can enter a promo code while booking. Current offers are shown on the website.' },
  { q: 'Which cities are you in?', k: ['city', 'cities', 'location', 'karachi', 'lahore', 'islamabad', 'murree', 'multan'], a: 'Waypoint Hotels are in Karachi, Lahore, Islamabad, Murree and Multan.' },
  { q: 'Where can I see my bill?', k: ['bill', 'invoice', 'receipt', 'charges', 'payment history'], a: 'Open My bookings to view and pay your bill. Invoices lets you print or save them as PDF, and Payment history lists your payments.' },
  { q: 'Are amenities added to my room bill?', k: ['amenity bill', 'extra charge', 'add to bill', 'added to my room bill'], a: 'Yes. Amenity slots booked during your stay are added to your room bill. Without a room booking, they are billed separately.' },
  { q: 'How do I book a pool or gym slot?', k: ['slot', 'gym slot', 'pool slot', 'amenity', 'amenities', 'book pool', 'book gym', 'pass'], a: 'Open "Book amenity slot", choose the hotel, amenity, date, time and number of people. "Browse amenities" shows prices, timings and rules.' },
  { q: 'What time is the swimming pool open?', k: ['pool', 'swim', 'swimming'], a: 'The pool is open 7:00 AM to 10:00 PM. A slot costs Rs 2,500 per person. Please shower before entering; children under 12 need an adult.' },
  { q: 'Do you have a gym?', k: ['gym', 'fitness', 'workout', 'trainer'], a: 'Yes, the gym is open 5:00 AM to 11:00 PM. A slot costs Rs 1,500 per person. Sports shoes are required and trainers are available on request.' },
  { q: 'What is in the Game Zone?', k: ['game', 'game zone', 'snooker', 'arcade', 'playstation', 'ps5', 'table tennis'], a: 'Snooker and pool tables, table tennis, a PlayStation lounge and arcade machines, open 12:00 PM to 11:30 PM. A slot costs Rs 2,000 per person.' },
  { q: 'Is there a kids play area?', k: ['kid', 'kids', 'child', 'children', 'play area'], a: 'Yes. The supervised Kids Play Area is open 9:00 AM to 8:00 PM for ages 3 to 12. It costs Rs 1,000 per child.' },
  { q: 'What are the restaurant timings?', k: ['restaurant', 'cafe', 'dinner', 'lunch', 'timing', 'table'], a: 'The restaurant is open from 7:00 AM and the cafe from 8:00 AM, both until midnight. To reserve a table, open "Book a table".' },
  { q: 'How do I order food?', k: ['food', 'order', 'menu', 'room service', 'eat', 'khana'], a: 'Open "Restaurant menu & order", choose your hotel and dishes, then place the order. Follow it in "Track food orders". Room service is available 24 hours.' },
  { q: 'Is breakfast included?', k: ['breakfast', 'breakfast included', 'nashta'], a: 'Breakfast is included in the Family Fun package. For other rooms, please check the package details or ask the front desk.' },
  { q: 'Can I get laundry or a wake-up call?', k: ['laundry', 'wake up', 'wake-up', 'service', 'towel', 'pillow', 'blanket', 'housekeeping', 'cleaning'], a: 'Yes. Open "Request services" and choose room service, wake-up call, transport, laundry or other. The front desk receives your request.' },
  { q: 'Do you offer airport pickup?', k: ['airport', 'pickup', 'transport', 'taxi', 'transfer', 'car'], a: 'Open "Request services", choose Transport and add your flight time. The front desk will confirm the car and fare.' },
  { q: 'Something in my room is broken', k: ['broken', 'repair', 'maintenance', 'not working', 'complaint', 'kharab', 'ac'], a: `Open "Report maintenance", enter your room number and describe the problem. If it is urgent, call ${PHONE}.` },
  { q: 'Is Wi-Fi and parking free?', k: ['wifi', 'wi-fi', 'internet', 'parking'], a: 'High-speed Wi-Fi and secure parking are complimentary for all guests.' },
  { q: 'Do you allow pets?', k: ['pet', 'dog', 'cat'], a: 'Sorry, pets are not allowed, except certified service animals. Please tell us in advance if you travel with one.' },
  { q: 'Can I get an extra bed or late check-out?', k: ['extra bed', 'late check', 'late check-out', 'late checkout', 'early check', 'extend'], a: 'These depend on availability. Please ask the front desk. Extra charges may apply.' },
  { q: 'How do I rate my stay?', k: ['review', 'rating', 'rate my stay', 'feedback'], a: 'After check-out, open My bookings and tap "Rate your stay".' },
  { q: 'Where is my confirmation email?', k: ['email', 'confirmation', 'not received', "didn't get"], a: 'Confirmations go to the email on your account. Check your spam folder, or open My bookings to see your booking.' },
  { q: 'How do I change my password or profile?', k: ['password', 'profile', 'photo', 'forgot', 'reset', 'change my number'], a: 'Open "Profile & password" to update your details, photo or password. If you forgot your password, sign out and use "Forgot password?" on the sign-in page.' },
  { q: 'How do I contact the hotel?', k: ['contact', 'phone', 'call', 'number', 'human', 'agent', 'support', 'help'], a: `Our front desk is available 24/7 on ${PHONE}, or email ${EMAIL}.` },
];
const SUGGEST = ['How do I book a room?', 'How much do I pay when booking?', 'What is your cancellation policy?', 'What are check-in and check-out times?', 'Where can I see my bill?', 'How do I order food?', 'How do I book a pool or gym slot?', 'Are there any discounts?', 'How do I contact the hotel?'].map((q) => FAQ.find((f) => f.q === q));
const norm = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9-]+/g, ' ').trim()} `;
// Whole words only (plural allowed), so "car" does not match "card" and "cat" does not match "location".
const has = (t, k) => [k, `${k}s`].some((w) => t.includes(norm(w)));
function reply(text) {
  const t = norm(text); let best = null, score = 0;
  FAQ.forEach((f) => { const sc = f.k.reduce((n, k) => n + (has(t, k) ? k.length : 0), 0); if (sc > score) { score = sc; best = f; } });
  if (best) return best.a;
  if (/^ (hi|hello|salam|assalam|assalamualaikum|hey) /.test(t)) return 'Assalam o Alaikum! 👋 How can I help you today? Pick a question below or type your own.';
  if (/ (thanks|thank|shukria) /.test(t)) return "You're most welcome! Is there anything else I can help with?";
  return `I'm not sure about that one. Try the quick questions below, or call our front desk 24/7 at ${PHONE}.`;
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
        <div className="qchips">{SUGGEST.map((f) => <button key={f.q} onClick={() => send(f.q, f.a)}>{f.q}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); send(text.slice(0, 300)); }}><input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" aria-label="Message" /><button className="btn primary sm" aria-label="Send"><Send size={16} /></button></form>
      </motion.div>}</AnimatePresence>
      <button className="chatfab" onClick={() => setOpen(!open)} aria-label="Chat support">{open ? <X size={24} /> : <MessageCircle size={26} />}</button>
    </>
  );
}