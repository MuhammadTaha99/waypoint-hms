const nodemailer = require('nodemailer');

const configured = () => !!(process.env.MAIL_USER && process.env.MAIL_PASS);
let transport;
const getTransport = () => transport || (transport = nodemailer.createTransport({
  host: process.env.MAIL_HOST || 'smtp.gmail.com',
  port: Number(process.env.MAIL_PORT || 465),
  secure: Number(process.env.MAIL_PORT || 465) === 465,
  auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
}));

const { billOf, extrasOf } = require('./bill');
const money = (n) => 'Rs ' + Number(n || 0).toLocaleString('en-PK');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const layout = (title, body, cta) => `<div style="background:#0c1320;padding:32px 12px;font-family:Segoe UI,Arial,sans-serif">
<div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden">
<div style="background:#101827;padding:22px 28px"><span style="color:#d6b779;font-size:26px;letter-spacing:2px;font-family:Georgia,serif">WAYPOINT</span><span style="color:#a1aab8;font-size:12px;margin-left:10px;letter-spacing:3px">HOTELS</span></div>
<div style="padding:28px;color:#1b2433;line-height:1.6"><h2 style="margin:0 0 12px;font-family:Georgia,serif;color:#101827">${esc(title)}</h2>${body}
${cta ? `<p style="margin:26px 0 6px"><a href="${esc(cta[1])}" style="background:#d6b779;color:#1a1405;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">${esc(cta[0])}</a></p>` : ''}
</div><div style="background:#f3f4f7;padding:14px 28px;color:#7b8494;font-size:12px">Waypoint Hotels · Pakistan · This is an automated message.</div></div></div>`;

const rows = (pairs) => `<table style="width:100%;border-collapse:collapse;margin:14px 0">${pairs.map(([k, v]) => `<tr><td style="padding:8px 0;color:#7b8494;border-bottom:1px solid #eceef3">${esc(k)}</td><td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #eceef3">${esc(v)}</td></tr>`).join('')}</table>`;
const client = () => (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();


// Premium invoice e-mail (table-based + inline styles so it renders in Gmail/Outlook).
const STAMP = { Paid: ['PAID', '#1f7a4d', '#e6f4ec'], Partial: ['PARTIALLY PAID', '#b7791f', '#fbf1dc'], Unpaid: ['PAYMENT DUE', '#a33a3a', '#fbeaea'] };
const signed = (n) => (n < 0 ? '− ' : '') + money(Math.abs(n));
function invoiceEmail(i, hotel) {
  const [label, fg, bg] = STAMP[i.status] || STAMP.Unpaid;
  const stamp = i.createdAt || i.issuedAt; const issued = new Date(stamp); const issuedTxt = isNaN(issued) ? esc(stamp || '') : issued.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' }) + (String(stamp).length > 10 ? ', ' + issued.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi' }).toUpperCase() : '');
  const lines = (i.items || []).map((x, n) => `<tr><td style="padding:13px 10px;border-bottom:1px solid #eee6d3;background:${n % 2 ? '#fbf7ec' : '#fffdf8'};color:#14203a;font-size:14px">${esc(x.label)}${x.qty > 1 ? `<br><span style="color:#8a93a3;font-size:12px">${x.qty} × ${money(x.amount / x.qty)}</span>` : ''}</td><td align="right" style="padding:13px 10px;border-bottom:1px solid #eee6d3;background:${n % 2 ? '#fbf7ec' : '#fffdf8'};color:#14203a;font-size:14px;font-weight:600;white-space:nowrap">${signed(x.amount)}</td></tr>`).join('');
  const addr = [hotel.address, hotel.city].filter(Boolean).map(esc).join(', ');
  return `<div style="background:#e9e6df;padding:32px 12px;font-family:'Segoe UI',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:auto;background:#fffdf8;border-radius:14px;overflow:hidden;box-shadow:0 8px 30px rgba(11,20,38,.18)">
<tr><td style="background:#0b1426;padding:30px 34px 26px"><table role="presentation" width="100%"><tr>
<td><div style="color:#e9cf94;font-family:Georgia,serif;font-size:26px;letter-spacing:7px">WAYPOINT</div><div style="color:#a9b3c7;font-size:10px;letter-spacing:5px;margin-top:6px">HOTELS &amp; RESORTS</div></td>
<td align="right"><div style="color:#e9cf94;font-family:Georgia,serif;font-size:22px;letter-spacing:4px">INVOICE</div><div style="color:#d3d9e6;font-size:12px;letter-spacing:1px;margin-top:6px">No. ${esc(i.number)}</div></td></tr></table></td></tr>
<tr><td style="height:4px;background:#c99a45;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 34px 6px;color:#14203a">
<p style="margin:0 0 4px;font-family:Georgia,serif;font-size:21px">Dear ${esc(i.guestName)},</p>
<p style="margin:0 0 22px;color:#667085;font-size:14px;line-height:1.6">Thank you for staying with <b style="color:#14203a">${esc(hotel.name)}</b>. Your invoice is below.</p>
<table role="presentation" width="100%" style="border-top:1px solid #e6dfcf;border-bottom:1px solid #e6dfcf"><tr>
<td style="padding:14px 0;font-size:12px;color:#667085"><div style="color:#98681b;font-size:10px;letter-spacing:3px;font-weight:700;margin-bottom:4px">ISSUED</div><span style="color:#14203a;font-size:14px;font-weight:600">${issuedTxt}</span></td>
<td style="padding:14px 0;font-size:12px;color:#667085"><div style="color:#98681b;font-size:10px;letter-spacing:3px;font-weight:700;margin-bottom:4px">ROOM</div><span style="color:#14203a;font-size:14px;font-weight:600">${esc(i.roomNumber || '-')}</span></td>
<td align="right" style="padding:14px 0"><span style="display:inline-block;background:${bg};color:${fg};border:1.5px solid ${fg};border-radius:6px;padding:6px 14px;font-size:11px;font-weight:800;letter-spacing:2.5px">${label}</span></td></tr></table></td></tr>
<tr><td style="padding:18px 34px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:0 10px 9px;border-bottom:2px solid #14203a;color:#98681b;font-size:10px;letter-spacing:3px;font-weight:700">DESCRIPTION</td><td align="right" style="padding:0 10px 9px;border-bottom:2px solid #14203a;color:#98681b;font-size:10px;letter-spacing:3px;font-weight:700">AMOUNT</td></tr>${lines}
<tr><td style="padding:16px 10px 4px;color:#667085;font-size:14px">Subtotal</td><td align="right" style="padding:16px 10px 4px;color:#14203a;font-size:14px">${money(i.subtotal)}</td></tr>
<tr><td style="padding:4px 10px 14px;color:#667085;font-size:14px">Tax${hotel.taxRate != null ? ` (${hotel.taxRate}%)` : ''}</td><td align="right" style="padding:4px 10px 14px;color:#14203a;font-size:14px">${money(i.tax)}</td></tr></table></td></tr>
<tr><td style="padding:0 34px 28px"><table role="presentation" width="100%" style="background:#0b1426;border-radius:10px"><tr><td style="padding:18px 20px;color:#e9cf94;font-size:11px;letter-spacing:4px">TOTAL</td><td align="right" style="padding:18px 20px;color:#ffffff;font-family:Georgia,serif;font-size:24px">${money(i.total)}</td></tr></table></td></tr>
<tr><td style="background:#f6f1e4;padding:18px 34px;text-align:center;color:#8a93a3;font-size:11.5px;line-height:1.7"><span style="color:#14203a;font-weight:600">${esc(hotel.name)}</span>${addr ? `<br>${addr}` : ''}${hotel.phone ? `<br>${esc(hotel.phone)}` : ''}<br><span style="letter-spacing:2px;font-size:10px">WAYPOINT HOTELS · PAKISTAN · AUTOMATED MESSAGE</span></td></tr>
</table></div>`;
}

const templates = {
  welcome: ({ name }) => ({ subject: 'Welcome to Waypoint Hotels', html: layout(`Welcome, ${name}`, '<p>Your account is ready. Explore luxury hotels across Karachi, Lahore, Islamabad, Murree and Multan, and book your next stay in minutes.</p>', ['Browse hotels', client()]) }),
  staffInvite: ({ name, role, link }) => ({ subject: 'Your Waypoint staff account', html: layout(`Hello ${name}`, `<p>An account with the role <b>${esc(role)}</b> was created for you. Set your password using the button below (valid for 24 hours).</p>`, ['Set my password', link]) }),
  booking: ({ booking: b, hotel, extras = [], payment }) => ({ subject: `Booking confirmed: ${b.code} · ${hotel.name}`, html: layout('Your booking is confirmed', `<p>Dear ${esc(b.guestName)}, thank you for choosing <b>${esc(hotel.name)}</b>.</p>${rows([['Booking code', b.code], ['Booked on', new Date(b.createdAt || Date.now()).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: process.env.TZ_DISPLAY || 'Asia/Karachi' })], ['Hotel', `${hotel.name}, ${hotel.city}`], ['Room', `${b.roomType} · ${b.roomNumber}`], ['Check-in', b.checkIn], ['Check-out', b.checkOut], ['Nights', b.nights], ['Guests', b.guests], ['Room total (incl. tax)', money(b.total)], ...extras.map((a) => [`${a.amenityName} · ${a.date} ${a.time} (pass ${a.pass})`, money(a.amount)]), ['Total bill (incl. tax)', money(billOf(b))], ...(payment ? [['Paid online now (advance)', money(payment.amount)], ['Balance to pay later', money(Math.max(0, billOf(b) - (b.paid || 0)))]] : [])])}<p style="color:#7b8494;font-size:13px">${esc(hotel.policy || '')}</p>`, ['Manage my booking', `${client()}/app/my-bookings`]) }),
  cancelled: ({ booking: b, hotel }) => ({ subject: `Booking cancelled: ${b.code}`, html: layout('Your booking was cancelled', `<p>Booking <b>${esc(b.code)}</b> at ${esc(hotel.name)} (${esc(b.checkIn)} to ${esc(b.checkOut)}) has been cancelled.</p><p>We hope to host you again soon.</p>`) }),
  invoice: ({ invoice: i, hotel }) => ({ subject: `Invoice ${i.number} · ${hotel.name}`, html: invoiceEmail(i, hotel) }),
  reviewInvite: ({ booking: b, hotel }) => ({ subject: `How was your stay at ${hotel.name}?`, html: layout('How was your stay?', `<p>Dear ${esc(b.guestName)}, thank you for staying at <b>${esc(hotel.name)}</b> (${esc(b.checkIn)} to ${esc(b.checkOut)}).</p><p>Your honest opinion helps future guests choose. Only guests who have stayed can write a review.</p><p><a href="${client()}/app/my-bookings" style="background:#b8924a;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Rate your stay</a></p>`) }),
  payment: ({ payment: p, booking: b, hotel }) => ({ subject: `Payment received ${p.ref} · ${hotel.name}`, html: layout('Payment received', `<p>Thank you, ${esc(b.guestName)}. We received your payment.</p>${rows([['Reference', p.ref], ['Booking', b.code], ['Method', p.method + (p.last4 ? ` ····${p.last4}` : '')], ['Amount paid', money(p.amount)], ['Total bill', money(billOf(b))], ['Balance due', money(Math.max(0, billOf(b) - b.paid))]])}`) }),
  reset: ({ name, link }) => ({ subject: 'Reset your Waypoint password', html: layout('Password reset', `<p>Hi ${esc(name)}, we received a request to reset your password. This link is valid for 30 minutes. If you did not ask for this, you can ignore this email.</p>`, ['Reset password', link]) }),
  passwordChanged: ({ name }) => ({ subject: 'Your Waypoint password was changed', html: layout('Password changed', `<p>Hi ${esc(name)}, your password was just changed. If this wasn't you, reset it immediately or contact the hotel.</p>`) }),
  amenity: ({ ab, hotel }) => ({ subject: `Amenity booked: ${ab.amenityName}`, html: layout('Amenity booking confirmed', rows([['Hotel', hotel.name], ['Amenity', ab.amenityName], ['Date', ab.date], ['Time', ab.time], ['People', ab.persons], ['Amount', money(ab.amount)], ['Access pass', ab.pass]])) }),
  table: ({ t, hotel }) => ({ subject: `Table reserved at ${hotel.name}`, html: layout('Table reservation confirmed', rows([['Hotel', hotel.name], ['Date', t.date], ['Time', t.time], ['Guests', t.guests]])) }),
  order: ({ o, hotel }) => ({ subject: `Order received · ${hotel.name}`, html: layout('We got your food order', `${rows((o.items || []).map((i) => [`${i.qty} x ${i.name}`, money(i.qty * i.price)]))}<p>Total <b>${money(o.total)}</b>, added to your room bill.</p>`) }),
};

// Never throws: email problems must not break a booking or signup.
async function sendMail(type, to, data) {
  if (!to) return false;
  try {
    const { subject, html } = templates[type](data);
    if (!configured()) { console.log(`[email not configured] would send "${subject}" to ${to}`); return false; }
    await getTransport().sendMail({ from: process.env.MAIL_FROM || process.env.MAIL_USER, to, subject, html });
    console.log(`[email] sent "${subject}" to ${to}`);
    return true;
  } catch (err) { console.error(`[email] failed (${type} -> ${to}): ${err.message}`); return false; }
}
module.exports = { sendMail, mailConfigured: configured };
