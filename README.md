# Waypoint Hotels

A full-stack **Hotel Management System** built with the MERN stack: a public booking website and five role-based panels for hotel operations.

**[View Live Demo](https://waypoint-hotels.vercel.app)**

![Waypoint Hotels home page](docs/waypoint-home.png)

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)

## Overview

Waypoint covers the guest journey from search to check-out, for 28 hotels across Karachi, Lahore, Islamabad, Murree and Multan. Rooms, amenities and restaurant orders are combined into a single bill.

## Features

- **Online booking** with offers, promo codes and date confirmation
- **One combined bill** for room, amenities and food, with invoices sent by e-mail
- **Restaurant and cafe**: table booking, room service and order tracking
- **Automated housekeeping**: check-out creates and assigns a cleaning task
- **Verified reviews**: only checked-out guests can review a stay
- **Audit trail** of sign-ins, changes and payments, with CSV export
- **Two themes** (Basic and Luxury) and a keyword-based help chat

## User Roles

| Role | Main responsibilities |
|---|---|
| **Admin** | Users, hotels, rates, offers, reports, demand forecast, audit logs |
| **Manager** | Occupancy and revenue, inventory, duty roster, approvals |
| **Receptionist** | Walk-in bookings, check-in and check-out, billing |
| **Housekeeping** | Room status, cleaning tasks, maintenance, supplies |
| **Guest** | Search and book, food orders, service requests, invoices, reviews |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, React Router, Framer Motion, Recharts |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB Atlas |
| Security | JWT, bcrypt, Helmet, rate limiting |
| E-mail | Nodemailer (SMTP) |

## Getting Started

### Prerequisites
- Node.js and npm
- A MongoDB Atlas cluster (not needed for demo mode)

### Installation

```bash
git clone https://github.com/MuhammadTaha99/waypoint-hms.git
cd waypoint-hms
npm run install:all
```

### Quick demo (no database)

```bash
npm run demo
```
This runs the whole interface with an in-browser mock backend.

### Full setup

Create `backend/.env`:

```env
MONGODB_URI=your-mongodb-connection-string
JWT_SECRET=a-long-random-string
CLIENT_URL=http://localhost:5173
SEED_ADMIN_EMAIL=your-admin-email
SEED_ADMIN_PASSWORD=a-strong-password

# Optional: without these, e-mails are printed in the terminal
MAIL_HOST=smtp.gmail.com
MAIL_PORT=465
MAIL_USER=
MAIL_PASS=
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_DEMO_LOGINS=0
```

Then run:

```bash
npm run seed            # load hotels, rooms, amenities and menu
npm run dev:backend     # http://localhost:5000
npm run dev:frontend    # http://localhost:5173
```

## Project Structure

```
waypoint-hms/
├── backend/
│   ├── controllers/    # request handling
│   ├── models/         # Mongoose schemas
│   ├── routes/         # API routes
│   ├── shared/         # offers, availability, catalog logic
│   ├── utils/          # mailer, billing, audit, migrations
│   └── server.js
└── frontend/
    └── src/            # React pages and components
```

## Testing

With the API running on a freshly seeded database:

```bash
cd backend
npm test
```

## Note on Payments

Card, Easypaisa and JazzCash payments are **simulated** for demonstration. No real money is processed. Connect a licensed payment gateway before production use.

## Author

**Muhammad Taha** · [GitHub](https://github.com/MuhammadTaha99)
