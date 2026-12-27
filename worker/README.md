# FEOL API Worker

Cloudflare Worker API for FEOL. All payment-provider and Supabase service-role credentials stay server-side.

## Routes
- `GET /api/health` — health check.
- `POST /api/payments/create-order` — requires a Supabase access token; validates products and prices against the database, creates a pending order, then creates a Razorpay order.
- `POST /api/payments/verify` — requires the signed-in customer's token and verifies the Razorpay checkout signature.
- `POST /api/payments/webhook` — verifies the raw-body Razorpay webhook signature and processes captured/failed events.

## Worker secrets
Set these with `wrangler secret put NAME`:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Set `ALLOWED_ORIGINS` as a comma-separated Worker variable containing the exact production storefront origin(s), for example `https://your-domain.example`. Do not use a wildcard in production.

## Create-order request
```json
{
  "customer_name": "Customer",
  "phone": "9876543210",
  "address": { "line1": "Street", "city": "City", "state": "State", "postal_code": "000000", "country": "India" },
  "items": [{ "product_id": "product-id-from-database", "quantity": 1 }]
}
```

The Worker calculates item prices from `public.products`; client-submitted prices are never trusted. The optional `shipping_paise` value is currently accepted as a server-validated non-negative integer only for development. Before production, calculate shipping on the server from a trusted rate source and enforce inventory reservation/stock decrement in a database transaction or RPC.

## Razorpay dashboard
Create a webhook pointing to `/api/payments/webhook` and subscribe to `payment.captured`, `payment.failed`, and `order.paid`. Store the webhook secret as `RAZORPAY_WEBHOOK_SECRET`.

## Important launch blockers
- Apply `supabase/schema.sql` and insert real product rows with correct paise prices and stock.
- Configure Supabase Phone Auth and an SMS provider for OTP.
- Configure the Razorpay account, keys, allowed origins, and webhook.
- Connect the frontend checkout to these endpoints and test with Razorpay test mode.
- Add atomic inventory reservation, order cleanup, rate limiting, abuse protection, COD workflow, and shipping integration before accepting live orders.


## Shiprocket shipment and tracking
- `POST /api/shipping/create` — admin-only. Requires a FEOL admin bearer token and an existing paid or COD order. The Worker loads the order and its items from Supabase; it does not accept customer/order totals from the browser.
- `GET /api/shipping/track/:orderId` — signed-in customer can track only their own order; an admin can track any order.

Additional Worker secrets:
- `SHIPROCKET_EMAIL`
- `SHIPROCKET_PASSWORD`
- `FEOL_ADMIN_TOKEN` — generate a long random secret and keep it private.

Additional Worker variables:
- `SHIPROCKET_PICKUP_LOCATION` — exact pickup-location name configured in Shiprocket.
- `ALLOWED_ORIGINS` — comma-separated exact storefront origins.
- Optional parcel defaults: `PARCEL_LENGTH_CM`, `PARCEL_BREADTH_CM`, `PARCEL_HEIGHT_CM`, `PARCEL_WEIGHT_KG`.

Apply `supabase/migrations/20261227_shiprocket_tracking.sql` before enabling shipment creation. Confirm parcel dimensions/weight and pickup location with your actual fulfilment setup. Test with a non-production order before shipping real customer orders.
