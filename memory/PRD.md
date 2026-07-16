# Mewada Mart — PRD

## Vision
India-first, production-ready e-commerce mobile platform with three roles (Admin, Seller, Customer), online-only payments, and KYC-gated seller onboarding. Architecture is stateless and role-scoped so it can scale horizontally and layer AI (recommendations, semantic search, fraud detection) without rework.

## Roles & Journeys
- **Customer** — Browse categories & products, search, add to cart, checkout (mock card), track order (placed → shipped → delivered), request returns.
- **Seller** — Register with Aadhaar (12 digits) + PAN (ABCDE1234F). After admin KYC approval, list/manage products, view sales dashboard, advance order status.
- **Admin** — Platform metrics (revenue, users, sellers, orders, pending KYC), approve/reject seller KYC, view all orders.

## Tech
- **Frontend**: Expo SDK 54 (React Native + expo-router file-based routes), SecureStore auth persistence.
- **Backend**: FastAPI + Motor (async MongoDB), JWT (HS256) bearer auth with bcrypt password hashing.
- **DB**: MongoDB collections — `users, categories, products, carts, orders, returns` — with indexes on `id` and `email`.
- **Auth**: `/api/auth/register`, `/api/auth/login`, `/api/auth/me` (Bearer).
- **RBAC**: `require_roles(...)` dependency; verified 401/403 across all routes.
- **Mocks**: Payment always succeeds (`MOCK-{txn}`); KYC = format validation only.

## Seeded demo data
- Admin, one KYC-approved seller ("Mewada Fashion Store"), one customer.
- 5 categories, 6 sample products across Fashion/Beauty/Home Decor/Electronics.

## Route map
- `(auth)/login`, `(auth)/register`, `(auth)/seller-register`
- `(customer)/{home, cart, orders, profile, product/[id], checkout, order/[id]}`
- `(seller)/{dashboard, products, add-product, orders, profile}`
- `(admin)/{dashboard, kyc, orders, profile}`

## Non-goals (deferred)
- Real Razorpay/Stripe integration, real KYC provider, chat, reviews, wishlists, push, coupons.

## Future-ready hooks
- Product embeddings for semantic search / recommendations.
- Order timeline events → ML fraud & delivery-ETA models.
- Seller sales aggregates → payout automation.
