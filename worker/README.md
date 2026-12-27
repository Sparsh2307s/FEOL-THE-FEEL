# FEOL API Worker

This directory is the server-side integration boundary. Keep all provider secrets in Cloudflare Worker secrets, never in Vite environment variables or committed files.

## Required secrets
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- RAZORPAY_KEY_ID
- RAZORPAY_KEY_SECRET
- RAZORPAY_WEBHOOK_SECRET
- SHIPROCKET_EMAIL
- SHIPROCKET_PASSWORD

## Routes to implement and verify before launch
- GET /api/health
- POST /api/payments/create-order — validate server-side cart and amount, then create Razorpay order
- POST /api/payments/verify — verify Razorpay signature and persist payment state
- POST /api/payments/webhook — verify webhook signature and process idempotently
- POST /api/shipping/create — create shipment only for a valid persisted order
- GET /api/shipping/track/:orderId — return authorized tracking details

Do not expose the Supabase service-role key or Shiprocket/Razorpay secrets to the browser. Add rate limits, schema validation, idempotency, and authorization before production.
