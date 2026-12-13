# Waypoint Hotels · Hotel Management System (MERN)

5 role-based panels (Admin, Manager, Receptionist, Housekeeping, Guest) + public booking website.
28 hotels in 5 Pakistani cities (Karachi, Lahore, Islamabad, Murree, Multan), amenities (pool, gym, game zone,
restaurant & cafe, kids area), restaurant ordering, e-mails, MongoDB Atlas.

```
**Live demo:** https://waypoint-hotels.vercel.app

![Waypoint Hotels](docs/waypoint-home.png)

waypoint/
  backend/   Express + Mongoose API  (models, controllers, routes, utils/mailer.js, seed.js, shared/)
  frontend/  React + Vite + Framer Motion (pages/panels.jsx = all 5 panels, Landing, HotelPage, Auth)
```

## 1. Install
```bash
npm run install:all
```

## 2. MongoDB Atlas (database)
1. https://cloud.mongodb.com → create a free **M0 cluster**.
2. **Database Access** → Add user (username + password). Avoid special characters in the password, or URL-encode them.
3. **Network Access** → Add IP address → your IP (or `0.0.0.0/0` while testing only).
4. **Connect → Drivers** → copy the string, add the DB name `waypoint` before the `?`.
5. `cd backend && cp .env.example .env` (Windows: `copy .env.example .env`) and paste it into `MONGODB_URI`.
6. Set `JWT_SECRET` to a long random string: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 3. E-mail (booking confirmation, password reset, invoices, new staff)
Easiest = Gmail with an **App password**:
1. Use (or create) a Gmail account for the hotel, e.g. `waypointhotels.pk@gmail.com`.
2. Google Account → Security → turn on **2-Step Verification**.
3. Open https://myaccount.google.com/apppasswords → create one named "Waypoint" → copy the 16 letters.
4. In `backend/.env`:
```
MAIL_HOST=smtp.gmail.com
MAIL_PORT=465
MAIL_USER=waypointhotels.pk@gmail.com
MAIL_PASS=abcdefghijklmnop
MAIL_FROM="Waypoint Hotels <waypointhotels.pk@gmail.com>"
```
Gmail allows roughly 500 mails/day. For production use Brevo / Resend / SendGrid SMTP (same 4 variables, different host).
If `MAIL_USER/MAIL_PASS` are empty the app still works; e-mails are only printed in the terminal.

E-mails sent: welcome, **booking confirmed**, booking cancelled, invoice (check-out / on demand), **password reset link (valid 30 min)**,
password changed, amenity booked, table reserved, food order received, new staff account (link to set password).

## 4. Seed + run
```bash
npm run seed                 # loads 28 hotels, rooms, amenities, menu + demo data (use `-- --reset` to wipe first)
npm run dev:backend          # http://localhost:5000/api/health
npm run dev:frontend         # http://localhost:5173
```
Demo logins (password `Waypoint@123`): `admin@gmail.com`, `manager@gmail.com`, `reception@gmail.com`, `housekeeping@gmail.com`, `guest@gmail.com`.
**Change these passwords before going live** and set `VITE_DEMO_LOGINS=0` in `frontend/.env`.

No backend yet? `npm run demo` runs the whole UI with an in-browser fake backend.

## Panels (src/pages/panels.jsx)
| Panel | Highlights |
|---|---|
| Admin | users/roles, permissions, staff & guest accounts, hotels, room rates, tax & policy, reports, demand forecast, bookings & billing, amenities (price/timing/capacity), packages, restaurant menu, kitchen staff, activity logs, backup |
| Manager | occupancy/revenue, inventory & pricing, room status, duty roster (incl. lifeguard/trainer), discount/refund approvals, billing, feedback, maintenance, amenity & restaurant reports, food stock & wastage, CSV export + print/PDF |
| Receptionist | arrivals/departures, availability calendar, walk-in booking, check-in (key) / check-out + final bill, assign room, extra charges, invoices (print/email), guest profiles, amenity booking + guest pass, table booking, room-service orders |
| Housekeeping | (from your housekeeping-panel) dashboard, room status board, tasks pending→in-progress→completed, maintenance workflow, supplies stock, profile photo; plus amenity/restaurant cleaning, tray collection, equipment issues |
| Guest | register/login, search & book online, my bookings, amenities + slot booking, menu + order to room, table booking, order tracking, service requests, maintenance report, invoices, payment history, ratings, profile |

Check-out automatically: frees the room, marks it dirty, creates a cleaning task for housekeeping, builds the invoice and e-mails it.
Room-service orders and amenity bookings are added to the room bill when the guest is checked in.

## Photos
Your own photos live in `frontend/src/assets/images/` (hotel exteriors, rooms, lobby, pool, game zone). `backend/shared/catalog.mjs`
refers to them as `local:ext-1`, `local:room-std`, `local:game-1` and so on. To use another photo, drop a new `.jpg` into that folder
or paste any `https://` URL into the hotel / room / amenity form in the Admin panel. Gym, Kids Play Area and food photos still use
Unsplash links (no photos were supplied); replace them the same way. If a photo can't load, a generated illustration is shown.
Run `npm run seed -- --reset` after changing catalog.mjs.

## One bill for room + amenities + food
Amenities picked while booking (or booked later for the same stay) and room-service orders are added to the booking's bill,
with the hotel tax. Guests see it in **My bookings → View bill**; staff in **Bookings → View bill**. Cancelling an amenity slot removes its charge.
Check-out turns the bill into an invoice and emails it.

## Payments
Guests choose **Pay at hotel**, **Card**, **Easypaisa**, or **JazzCash** while booking, or later with **Pay now**.
Staff (Admin / Manager / Receptionist) can take **Cash** or **Card (POS)** payments and see every payment under **Payments**.
Receipts are e-mailed. Card numbers and CVV are validated but never stored (only brand + last 4 digits).
**Important:** the gateway in `backend/controllers/payments.js` is a *simulator* (test card 4242 4242 4242 4242; 4000 0000 0000 0002 is declined).
To take real money, replace the block marked "simulated gateway" with your provider (PayFast, Safepay, JazzCash, Easypaisa or a bank gateway) and use their hosted payment page.

## Offers & discounts
Guests get savings while booking. **Automatic offers** (Stay 3 nights = 12%, Early bird 14+ days ahead = 15%) apply by themselves, the best one wins.
**Promo codes** (`WELCOME10`, `WEEKEND5K`, `SUMMER20`) are typed in the booking form and checked live ("You save Rs ...").
One automatic offer + one code can stack, capped at 40% of the pre-tax stay. The discount is calculated on the **server** (`backend/shared/offers.mjs`,
used by `POST /bookings/quote` and `POST /bookings/book`), saved on the booking and shown on the bill and invoice as a Discount line.
Admin manages offers under **Offers & discounts** (collection `offers`). Existing databases get the starter offers automatically at server start; `npm run seed -- --reset` also adds them.

## Guest panel video
The guest **Home** page opens with a light, silent, looping background video (`frontend/src/assets/video/guest-hero.mp4`, built from the hotel photos).
Replace that file (keep the name) to use your own. It pauses and shows a still image for people with "reduce motion" turned on.

## Profile photo prompt
Until a user adds a profile photo, a "Add a profile photo" dialog opens at the start of every panel (all roles). "Maybe later" closes it until the next panel start.

## Chat support
A floating chat box on every page answers 17 common hotel questions (check-in times, cancellation, payments, pool/gym/game zone, kids, restaurant, Wi-Fi, parking, pets, password reset...).
It is a keyword-based demo bot in `frontend/src/components/Chat.jsx`; edit the `FAQ` list or connect a live-chat / AI service in `reply()`.

## Housekeeping separation
Cleaning tasks, room cleaning status and supplies are housekeeping work: only Housekeeping (and Admin) can change them, Managers can
only view. Every task has exactly one assignee and a housekeeper only sees (and can update) **their own** tasks and notifications. Managers/Admin assign and re-assign
(Assign cleaning tasks). Check-out auto-assigns the cleaning task to the least busy housekeeper. Hotel-wide notifications are role-targeted
(e.g. new bookings go to Manager + Receptionist, repair requests to Housekeeping + Manager). Housekeeping dashboards show no revenue or guest data.

## Notes
- Roles: `admin, manager, receptionist, housekeeping, guest`. Kitchen / lifeguard / trainer staff are staff users with a *department* (receptionist role).
- Passwords are bcrypt-hashed; reset tokens are stored hashed and expire in 30 minutes; auth routes are rate-limited.
- Payment gateway is not included (guests pay at the hotel; staff mark invoices paid).

## What is new in v4
- **Logo + splash screen** (`components/Brand.jsx`), **button hover colours and the smash / re-form click effect** (`components/Fx.jsx`, `styles/fx.css`). Buttons with the class `no-smash` skip the smash.
- **Restaurant and Cafe are separate outlets at every hotel.** Guests pick any city and hotel in *Restaurant & Cafe* and *Book a table*. Menu items have a `venue` (`Restaurant` or `Cafe`); tables and orders remember it.
- **Existing database? No re-seed needed.** On start the server runs `backend/utils/migrate.js` (safe to run again and again): renames the old package to *Signature Escape*, adds a Cafe to every hotel and tags the menu with a venue.
- **Profile photo**: upload at registration, a one-time prompt after sign-in if there is no photo, and *Profile* page (drag and drop, remove). Shown in the sidebar, top bar and user tables.
- **Validation everywhere**: shared rules in `frontend/src/utils/validate.js` (inline messages in every form) and the same rules on the server (models, auth, bookings, tables, payments with Luhn + expiry).
- **Booking rules**: editing a booking checks that the room is free; guest cancellations inside 48 hours are flagged (first night may be charged).
- **Tests**: with the API running on a freshly seeded database, `cd backend && npm test` runs 47 checks (set `API=http://localhost:5000/api` if your port differs).

## System history & audit trail (admin)
Admin panel → **System history & audit**. Every sign-in (and failed sign-in), password change, create / update / delete (with "old → new" values), booking, cancellation, check-in / check-out, charge and payment is stored in the `logs` collection with who (name + role), when (date and time), which record, details, hotel and IP address. Filter by type, module, role and date, search, and export to CSV. The page is read-only. Code: `backend/utils/audit.js`, `frontend/src/pages/Audit.jsx`.

## Themes
Top bar (and the public site menu) has two modes: **Basic** (the normal light look) and **Luxury** (midnight navy + champagne gold on ivory). The choice is remembered per browser (`frontend/src/styles/themes.css`, `frontend/src/utils/theme.js`). All Luxury rules are scoped to `html[data-theme="luxury"]`, so Basic is untouched.

## Booking time
The booking confirmation, My bookings / All bookings ("Booked on"), the bill and the confirmation email all show the date **and time** the booking was made.

## Landing page video
The public home page hero plays a silent background video (`frontend/src/assets/video/landing-hero.mp4`); the guest panel Home has its own (`guest-hero.mp4`). Replace either file to change it.

Photos: every hotel now has its own hero photo (28 different), gallery and room photos (frontend/src/assets/images, hx-* exteriors, hr-* rooms). The Top-rated hotels row on the home page slides by itself (pauses on hover).

Note: the profile-photo pop-up that used to appear at the start of every panel was removed. Photos are still added from **My profile**.

## Verified guest reviews (no fake reviews)
- **No sample reviews anywhere.** The old hard-coded review list is gone, hotels are seeded with `rating: 0, reviews: 0` and no sample feedback. A hotel without reviews shows **New** / "No reviews yet".
- **Only real guests can review, only after check-out.** `POST /bookings/:id/review` accepts a review only if the booking belongs to the signed-in guest **and** its status is `Checked-out`; one review per booking (unique index). Staff and other guests are refused. The old free-text "Stay" rating in *Feedback & ratings* is blocked too.
- **Hotel rating and review count are calculated** from the reviews (`backend/utils/reviews.js`); nobody can type them in (the hotels API ignores `rating` / `reviews`). On server start `migrate.js` resets any old invented numbers to what the real reviews say.
- **Review appears at check-out.** When reception checks a guest out, the guest gets a notification and an e-mail ("How was your stay?"), and a **Rate your stay** pop-up opens in the guest panel (on load, every 30 s, and right after check-out). "Maybe later" hides it until the next visit. It is also available any time as **My bookings -> Rate your stay**. Reviews are open for 90 days after check-out.
- Public pages show first name + last initial, a **Verified stay** badge, star breakdown and the optional ratings (cleanliness, staff, comfort, value).
- Admin / Manager panel -> **Guest reviews**: reply publicly. Only the admin can hide a review (recalculates the rating, written to the audit log).

## Guests confirm their dates before booking
In the booking window the guest must tick *"I have checked my dates: check-in ... and check-out ... (N nights)"* before the Confirm button works. The website sends `datesConfirmed: true`, and the **server refuses guest bookings without it** (staff bookings at the desk are not affected). The booking log notes "dates confirmed by guest".

Tests: `cd backend && npm test` now also covers date confirmation and the whole review flow (47 existing checks + new ones).
