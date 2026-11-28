# CanteenQ: canteen ordering with a live token

Students pre-order food, pick a pick-up time and get a token number, so they skip the queue. Staff move the order from placed to preparing to ready, and the student sees the change live.

**Stack:** Express, Mongoose, dotenv, bcrypt, jsonwebtoken, socket.io (backend). React, react-router-dom, Fetch API, Context API, socket.io-client (frontend).

## Run it

You need Node.js 18 or newer and MongoDB running locally (or a MongoDB Atlas connection string).

```bash
# 1. Backend
cd server
npm install
cp .env.example .env        # then change the two JWT secrets
npm run seed                # creates 3 demo accounts and a sample menu
npm run dev                 # API on http://localhost:5000

# 2. Frontend (new terminal)
cd client
npm install
npm run dev                 # app on http://localhost:5173
```

Open http://localhost:5173. The Vite dev server forwards `/api` and `/socket.io` to port 5000, so no CORS setup is needed.

**Demo accounts** (created by `npm run seed`):

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@canteenq.local | Admin@123 |
| Staff | staff@canteenq.local | Staff@123 |
| Student | student@canteenq.local | Student@123 |

**To see the live token:** log in as the student in one browser window and as staff in another (or a private window). Place an order as the student, then press "Start preparing" and "Mark ready" as staff. The student's ticket changes straight away and a notification pops up.

**One-server deploy:** run `npm run build` in `client/`. The Express server then also serves the built app from `client/dist`, so you only run `npm start` in `server/`.

## Features

- Register and log in with JWT access tokens (15 min) and refresh tokens (7 days). Passwords are hashed with bcrypt. Refresh tokens rotate on every use and are stored hashed, so logging out really ends the session.
- Roles: student, staff, admin. RBAC middleware (`requireRole`) guards the staff and admin routes, and the React routes are guarded too. New sign-ups are always students; an admin promotes staff on the Users page.
- Menu CRUD with price and availability (staff). Students see a sold-out item greyed out, and the menu updates live when staff change it.
- Order placement with a token number and total worked out on the server from database prices. Tokens restart at 1 every day and are handed out with an atomic counter, so two students never get the same number.
- Status flow `placed -> preparing -> ready`, one step at a time. Students see it live through Socket.io. Students only receive their own orders; staff receive all of them.
- Order history with paging, plus a report page: daily sales for the last 7 days and the most ordered items, built with MongoDB aggregation.
- **Unique twist, pick-up time slots.** Students choose a slot such as 1:00 PM when ordering. Each slot has a limit (default 15 orders) and passed or full slots cannot be picked. Staff get a strip showing how many orders are due in each slot, and can click a slot to filter the board.

## Folder map

```
server/src
  models/        User, MenuItem, Order, Counter
  controllers/   auth, menu, order, slot, report, user
  routes/index.js   every route and who may use it
  middleware/    authenticate + requireRole, cors
  socket.js      Socket.io auth, rooms and broadcasts
  utils/         tokens, slots, time, errors
  seed.js        demo data
client/src
  api.js         Fetch wrapper with automatic token refresh
  socket.js      shared socket connection
  context/       AuthContext, ToastContext
  pages/         Login, Register, Menu, MyOrders, StaffOrders, StaffMenu, Reports, Users
  components/    Navbar, Layout, ProtectedRoute, TokenTicket, StatusBadge
```

## API

All routes start with `/api`. "Login" means a `Authorization: Bearer <accessToken>` header.

| Method and path | Who | What |
| --- | --- | --- |
| POST `/auth/register` | public | Create a student account |
| POST `/auth/login` | public | Returns user, access token, refresh token |
| POST `/auth/refresh` | public | Swap a refresh token for a new pair |
| POST `/auth/logout` | public | Invalidate a refresh token |
| GET `/auth/me` | login | Current user |
| GET `/menu` | login | All menu items |
| POST `/menu`, PATCH `/menu/:id`, DELETE `/menu/:id` | staff, admin | Change the menu |
| GET `/slots` | login | Today's slots with how many orders each has |
| GET `/slots/summary?date=` | staff, admin | Orders due per slot, split by status |
| POST `/orders` | login | Place an order: `{ items: [{ menuItemId, quantity }], pickupSlot: "13:00" }` |
| GET `/orders/mine?page=&limit=` | login | Own order history |
| GET `/orders?date=&status=&slot=` | staff, admin | Orders of a day (default today) |
| GET `/orders/:id` | owner, staff, admin | One order |
| PATCH `/orders/:id/status` | staff, admin | `{ status: "preparing" }` or `"ready"` |
| GET `/reports/summary?date=` | staff, admin | Orders, sales, items sold, top items for a day |
| GET `/reports/daily-sales?days=7` | staff, admin | Orders and sales per day |
| GET `/reports/top-items?days=7` | staff, admin | Most ordered items over a period |
| GET `/users`, PATCH `/users/:id/role` | admin | Manage roles |

**Socket.io events** (the client connects with its access token):
`order:new` (to staff), `order:updated` (to staff and the order's owner), `slots:changed` and `menu:changed` (to everyone).

## Settings (`server/.env`)

See `.env.example`. The useful ones: `PICKUP_SLOTS` (for example `11:00,13:00`, or leave empty to generate slots from `SLOT_START`, `SLOT_END` and `SLOT_INTERVAL_MIN`), `MAX_ORDERS_PER_SLOT`, and `APP_TIMEZONE` (decides when a new day, and so token 1, starts).

## Notes

- Tokens are kept in the browser's localStorage to keep the app simple. For a real deployment, move the refresh token to an httpOnly cookie.
- The status flow only moves forward, so a wrong tap on "Mark ready" cannot be undone from the screen.
