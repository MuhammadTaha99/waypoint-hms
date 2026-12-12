// Premium printable invoice (used by "Print / PDF"). Navy + champagne gold to match the Luxury theme.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (n) => (n < 0 ? '− ' : '') + 'Rs ' + Math.abs(Number(n) || 0).toLocaleString('en-PK');
/* date + time when the value has a time part (an ISO timestamp), date only for old date-only values */
const fmtDateTime = (d) => { const x = new Date(d); if (isNaN(x)) return esc(d || '-'); const day = x.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }); return String(d).length > 10 ? `${day}, ${x.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}` : day; };
const fmtDate = (d) => { const x = new Date(d); return isNaN(x) ? esc(d || '-') : x.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }); };
const STAMP = { Paid: ['PAID', '#1f7a4d'], Partial: ['PARTIALLY PAID', '#b7791f'], Unpaid: ['PAYMENT DUE', '#a33a3a'] };

export function invoiceHtml(i, hotel = {}, { autoPrint = true } = {}) {
  const items = i.items || [];
  const [stampText, stampColor] = STAMP[i.status] || STAMP.Unpaid;
  const taxPct = hotel.taxRate != null ? ` (${hotel.taxRate}%)` : '';
  const rows = items.map((x, n) => {
    const qty = x.qty || 1; const unit = qty > 1 ? rs(x.amount / qty) : '';
    return `<tr><td class="n">${String(n + 1).padStart(2, '0')}</td><td class="d">${esc(x.label)}</td><td class="c">${qty}</td><td class="r">${unit}</td><td class="r b">${rs(x.amount)}</td></tr>`;
  }).join('');
  const hotelLines = [hotel.address, [hotel.city, 'Pakistan'].filter(Boolean).join(', '), [hotel.phone, hotel.email].filter(Boolean).join('  ·  ')].filter(Boolean).map(esc).join('<br>');

  return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(i.number)}</title>
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;background:#e9e6df;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;color:#14203a;font-size:13px;line-height:1.5}
.page{width:210mm;min-height:297mm;margin:20px auto;background:#fffdf8;position:relative;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.18)}
.band{background:linear-gradient(135deg,#0b1426,#14203a);color:#fff;padding:34px 44px 30px;display:flex;justify-content:space-between;align-items:flex-start}
.brand{font-family:Georgia,'Times New Roman',serif;font-size:30px;letter-spacing:.32em;color:#e9cf94;line-height:1}
.brand small{display:block;font-family:'Segoe UI',Arial,sans-serif;font-size:9.5px;letter-spacing:.5em;color:#a9b3c7;margin-top:9px}
.hotel{margin-top:14px;font-size:11.5px;color:#b9c2d3;line-height:1.7}
.hotel b{color:#fff;font-size:13px;font-weight:600;letter-spacing:.02em}
.title{text-align:right}
.title h1{margin:0;font-family:Georgia,serif;font-weight:400;font-size:34px;letter-spacing:.2em;color:#e9cf94}
.title .no{margin-top:8px;font-size:12px;color:#d3d9e6;letter-spacing:.08em}
.gold{height:4px;background:linear-gradient(90deg,#98681b,#e9cf94 50%,#98681b)}
.body{padding:34px 44px 0}
.meta{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:26px;padding-bottom:26px;border-bottom:1px solid #e6dfcf}
.lbl{font-size:9.5px;letter-spacing:.24em;text-transform:uppercase;color:#98681b;font-weight:700;margin-bottom:7px}
.meta .v{font-size:13px;line-height:1.65}.meta .v b{font-size:15px;font-weight:600}
.muted{color:#667085}
table{width:100%;border-collapse:collapse;margin-top:28px}
thead th{font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;color:#98681b;text-align:left;padding:0 10px 10px;border-bottom:2px solid #14203a;font-weight:700}
th.c,td.c{text-align:center}th.r,td.r{text-align:right}
tbody td{padding:14px 10px;border-bottom:1px solid #eee6d3;vertical-align:top}
td.n{color:#c99a45;font-family:Georgia,serif;width:40px}td.d{font-weight:500}td.b{font-weight:600}
tbody tr:nth-child(even) td{background:#fbf7ec}
.sum{display:flex;justify-content:space-between;align-items:flex-start;margin-top:26px;gap:30px}
.stamp{margin-top:8px;border:2.5px solid ${stampColor};color:${stampColor};padding:8px 20px;font-weight:800;letter-spacing:.28em;font-size:14px;border-radius:6px;transform:rotate(-5deg);opacity:.85}
.tot{width:300px}
.tot .row{display:flex;justify-content:space-between;padding:7px 0;color:#445}
.tot .grand{background:linear-gradient(135deg,#0b1426,#14203a);color:#fff;border-radius:10px;padding:15px 18px;margin-top:8px;display:flex;justify-content:space-between;align-items:center}
.grand span{font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:#e9cf94}
.grand b{font-family:Georgia,serif;font-size:22px;font-weight:400;color:#fff}
.note{margin:34px 0 0;padding:16px 20px;background:#fbf7ec;border-left:3px solid #c99a45;border-radius:0 8px 8px 0;font-size:11.5px;color:#556}
.foot{position:absolute;left:0;right:0;bottom:0}
.thanks{text-align:center;padding:0 44px 18px;font-family:Georgia,serif;font-size:16px;color:#14203a;letter-spacing:.04em}
.thanks small{display:block;font-family:'Segoe UI',Arial,sans-serif;font-size:10.5px;color:#8a93a3;margin-top:4px;letter-spacing:.06em}
.fbar{background:#0b1426;color:#8f9bb3;text-align:center;font-size:10px;letter-spacing:.2em;padding:12px;text-transform:uppercase}
@media print{html,body{background:#fff}.page{margin:0;box-shadow:none;width:auto;height:297mm;min-height:0}}
</style></head><body><div class="page">
<div class="band"><div><div class="brand">WAYPOINT<small>HOTELS &amp; RESORTS</small></div>
<div class="hotel"><b>${esc(hotel.name || 'Waypoint Hotels')}</b><br>${hotelLines}</div></div>
<div class="title"><h1>INVOICE</h1><div class="no">No. ${esc(i.number)}</div></div></div><div class="gold"></div>
<div class="body">
<div class="meta">
<div><div class="lbl">Billed to</div><div class="v"><b>${esc(i.guestName)}</b><br>${i.guestEmail ? `<span class="muted">${esc(i.guestEmail)}</span>` : ''}</div></div>
<div><div class="lbl">Stay details</div><div class="v">Room <b style="font-size:13px">${esc(i.roomNumber || '-')}</b><br><span class="muted">${esc(hotel.name || '')}</span></div></div>
<div><div class="lbl">Issued on</div><div class="v"><b style="font-size:13px">${fmtDateTime(i.createdAt || i.issuedAt)}</b><br><span class="muted">Currency: PKR</span></div></div>
</div>
<table><thead><tr><th>#</th><th>Description</th><th class="c">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
<div class="sum"><div class="stamp">${stampText}</div>
<div class="tot"><div class="row"><span>Subtotal</span><span>${rs(i.subtotal)}</span></div><div class="row"><span>Tax${taxPct}</span><span>${rs(i.tax)}</span></div>
${i.paid != null ? `<div class="row"><span>Total</span><span>${rs(i.total)}</span></div><div class="row"><span>Paid</span><span>${rs(i.paid)}</span></div><div class="grand"><span>Balance due</span><b>${rs(Math.max(0, i.total - i.paid))}</b></div>` : `<div class="grand"><span>Total due</span><b>${rs(i.total)}</b></div>`}</div></div>
${hotel.policy ? `<div class="note"><b style="color:#98681b;letter-spacing:.14em;font-size:9.5px;text-transform:uppercase">Hotel policy</b><br>${esc(hotel.policy)}</div>` : ''}
</div>
<div class="foot"><div class="thanks">Thank you for staying with us<small>We look forward to welcoming you again.</small></div><div class="fbar">Waypoint Hotels · Pakistan · Computer-generated invoice</div></div>
</div>${autoPrint ? '<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>' : ''}</body></html>`;
}

// "View bill → Print" for a booking. Pass the numbers BillModal already computes.
export function printBill(b, hotel, { base, sub, taxAmt, total, paid = 0 }) {
  const offers = (b.offers || []).length ? b.offers.map((o) => ({ label: `${o.title}${o.code ? ` (${o.code})` : ''}`, qty: 1, amount: -o.amount })) : b.discount ? [{ label: 'Discount', qty: 1, amount: -b.discount }] : [];
  const inv = {
    number: b.code, guestName: b.guestName, guestEmail: b.guestEmail, roomNumber: b.roomNumber,
    items: [{ label: `${b.roomType} x ${b.nights} night${b.nights > 1 ? 's' : ''}  (${b.checkIn} → ${b.checkOut})`, qty: b.nights, amount: base }, ...(b.charges || []).map((c) => ({ label: c.label, qty: 1, amount: c.amount })), ...offers],
    subtotal: sub, tax: taxAmt, total, paid, status: paid >= total && total > 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
    issuedAt: new Date().toISOString(),
  };
  const w = window.open('', '_blank'); if (!w) return;
  w.document.write(invoiceHtml(inv, hotel || {})); w.document.close();
}