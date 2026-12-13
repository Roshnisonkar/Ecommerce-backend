# E-Commerce Backend API

A production-level REST API for a full-stack e-commerce platform, built with **Node.js**, **Express.js**, and **MongoDB**. Plain JavaScript only — no TypeScript.

This is the **backend only**. It is designed to be consumed by a separate Next.js frontend (or any client) over REST.

---

## Tech Stack

- **Runtime**: Node.js (>=18), Express.js
- **Database**: MongoDB + Mongoose (with multi-document transactions for checkout/inventory)
- **Auth**: JWT (access + rotating refresh tokens), bcrypt password hashing, HTTP-only cookies for refresh tokens
- **Validation**: Zod
- **File uploads**: Multer (memory storage) → Cloudinary
- **Email**: Nodemailer (SMTP)
- **Logging**: Pino / Pino-HTTP (with secret redaction)
- **Security**: Helmet, CORS allowlist, express-rate-limit, express-mongo-sanitize, xss-clean, hpp
- **Scheduled jobs**: node-cron (token cleanup, low-stock alerts, abandoned-cart reminders)

---

## Project Structure

```
backend/
├── server.js                  # Entry point
├── src/
│   ├── app.js                 # Express app (middleware + routes)
│   ├── config/                # db, logger, cloudinary
│   ├── models/                # 19 Mongoose schemas
│   ├── middleware/             # auth, admin, validate, errorHandler, rateLimiter, upload
│   ├── validators/             # Zod schemas per resource
│   ├── controllers/            # Business logic per resource
│   ├── services/               # email, tokens, cloudinary, order, inventory, coupon, reports
│   ├── routes/                 # Express routers per resource + index
│   ├── utils/                  # ApiError, ApiResponse, asyncHandler, pagination, slugify, tokens
│   ├── jobs/                   # cron jobs
│   └── seed/                   # demo data seeder
```

---

## Getting Started

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Fill in your MongoDB URI, JWT secrets, Cloudinary credentials, and SMTP credentials.

### 3. Run MongoDB
Use a local MongoDB instance or a MongoDB Atlas cluster. **Note:** order placement and stock adjustments use multi-document transactions, which require MongoDB running as a replica set (a single-node replica set works fine for local dev, and Atlas clusters support this by default).

### 4. Seed demo data (optional but recommended)
```bash
npm run seed
```
This creates:
- Admin user: `admin@store.com` / `Admin@12345` (or your `.env` values)
- Demo customer: `customer@store.com` / `Customer@123`
- 5 categories, 5 brands, ~25 products, 2 coupons (`WELCOME10`, `FLAT200`)

### 5. Run the server
```bash
npm run dev     # nodemon, auto-reload
npm start       # production
```

Server boots on `http://localhost:5000` by default. Health check: `GET /api/v1/health`.

---

## API Overview

All routes are prefixed with `/api/v1`.

| Resource | Base path | Notes |
|---|---|---|
| Auth | `/auth` | register, login, refresh, logout, forgot/reset password, email verification |
| Users | `/users` | profile, avatar, admin user management |
| Products | `/products` | public catalog + admin CRUD + variants |
| Categories | `/categories` | public list + admin CRUD |
| Brands | `/brands` | public list + admin CRUD |
| Cart | `/cart` | add/update/remove items, apply/remove coupon |
| Wishlist | `/wishlist` | add/remove/list |
| Addresses | `/addresses` | CRUD + set default |
| Orders | `/orders` | checkout, order history, tracking, cancel, admin management |
| Payments | `/payments` | confirm payment, admin refund |
| Coupons | `/coupons` | admin CRUD (validation happens transparently via cart) |
| Reviews | `/reviews` | verified-purchase reviews, moderation, admin replies |
| Inventory | `/inventory` | admin stock levels, adjustments, transaction ledger |
| Notifications | `/notifications` | list, mark read, delete |
| Admin | `/admin/dashboard` | aggregated dashboard overview |
| Reports | `/reports` | revenue, sales, orders, customers, products, categories |

Every response follows a consistent envelope:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Products fetched.",
  "data": { "products": [...] },
  "meta": { "page": 1, "limit": 20, "totalItems": 87, "totalPages": 5 }
}
```

Errors follow:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed.",
  "errors": ["email: Invalid email address"]
}
```

---

## Key Design Notes

- **Checkout is transactional.** `orderService.placeOrderFromCart` validates stock, snapshots product/variant data into `OrderItem`, deducts stock, applies coupons, creates the order + a pending `Payment` record, and empties the cart — all inside a single MongoDB transaction. If any step fails, everything rolls back.
- **Inventory ledger.** Every stock change (sale, return, restock, manual adjustment) is written to `InventoryTransaction` for a full audit trail, alongside a live `Inventory` record with on-hand/reserved quantities.
- **Refresh tokens are rotated and revocable.** Each refresh token is hashed and stored server-side with a TTL index; refreshing issues a new token and revokes the old one, so a stolen token has a limited window and can be centrally revoked (`/auth/logout-all`).
- **Reviews require verified purchase detection** (checked against delivered orders) but do not block reviews from non-purchasers — they're just not marked "Verified Purchase".
- **All secrets are redacted from logs** via Pino's `redact` config, and error responses never leak stack traces in production.

---

## Environment Variables

See `.env.example` for the full list. At minimum you need:
```
MONGO_URI=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
CLIENT_URL=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
SMTP_HOST=
SMTP_USER=
SMTP_PASS=
```

---

## Connecting the Next.js Frontend

- Point your frontend's Axios instance `baseURL` to `http://localhost:5000/api/v1` (or your deployed URL).
- Send the access token as `Authorization: Bearer <token>` on every authenticated request.
- The refresh token is delivered as an HTTP-only cookie automatically — enable `withCredentials: true` (Axios) or `credentials: 'include'` (fetch) on the frontend, and add your frontend origin to `CLIENT_URL` for CORS.
- On a 401 response, call `/auth/refresh` (cookie sent automatically) to get a new access token, then retry the original request — implement this as an Axios response interceptor.
