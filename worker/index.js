const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
const encoder = new TextEncoder();

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

async function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function cors(response, origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((x) => x.trim()).filter(Boolean);
  const permitted = origin && (allowed.length === 0 ? env.APP_ENV !== "production" : allowed.includes(origin));
  const headers = new Headers(response.headers);
  if (permitted) headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET,POST,OPTIONS");
  headers.set("access-control-allow-headers", "content-type,authorization,x-razorpay-signature");
  headers.set("vary", "Origin");
  return new Response(response.body, { status: response.status, headers });
}

async function supabase(env, path, options = {}) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}): ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

async function currentUser(request, env) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const response = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${token}` }
  });
  return response.ok ? response.json() : null;
}

async function createPaymentOrder(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in is required before checkout." }, 401);
  const input = await request.json();
  const { customer_name, phone, address, items } = input || {};
  if (!customer_name || !/^\+?[0-9]{10,15}$/.test(String(phone || "").replace(/[\s-]/g, "")) ||
      !address || typeof address !== "object" || !Array.isArray(items) || !items.length || items.length > 20) {
    return json({ error: "Please provide valid customer, address and cart details." }, 400);
  }
  const quantities = new Map();
  for (const item of items) {
    if (!item?.product_id || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      return json({ error: "Invalid cart item." }, 400);
    }
    quantities.set(String(item.product_id), (quantities.get(String(item.product_id)) || 0) + item.quantity);
  }
  const ids = [...quantities.keys()];
  const products = await supabase(env, `products?id=in.(${ids.map(encodeURIComponent).join(",")})&active=eq.true&select=id,name,price_paise,stock`);
  if (products.length !== ids.length) return json({ error: "One or more products are unavailable." }, 409);
  const orderItems = [];
  let subtotal = 0;
  for (const product of products) {
    const quantity = quantities.get(product.id);
    if (product.stock < quantity) return json({ error: `${product.name} does not have enough stock.` }, 409);
    subtotal += product.price_paise * quantity;
    orderItems.push({ product_id: product.id, product_name: product.name, unit_price_paise: product.price_paise, quantity });
  }
  const destinationPin = String(address.postal_code || "");
  if (!/^\d{6}$/.test(destinationPin)) return json({ error: "A valid 6-digit delivery PIN code is required." }, 400);
  const quote = await getShiprocketRates(env, destinationPin, 0, subtotal / 100);
  if (!quote.options.length) return json({ error: "Delivery is not currently serviceable at this PIN code." }, 422);
  const shipping = Math.round(quote.options[0].rate * 100);
  const total = subtotal + shipping;
  if (total < 100 || total > 100000000) return json({ error: "Order total is outside the permitted range." }, 400);

  const [order] = await supabase(env, "orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify([{
      user_id: user.id, customer_name: String(customer_name).slice(0, 120),
      phone: String(phone).replace(/[\s-]/g, ""), address,
      subtotal_paise: subtotal, shipping_paise: shipping, total_paise: total,
      payment_method: "razorpay", payment_status: "pending", order_status: "payment_pending"
    }])
  });
  await supabase(env, "order_items", {
    method: "POST",
    body: JSON.stringify(orderItems.map((item) => ({ ...item, order_id: order.id })))
  });

  const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({ amount: total, currency: "INR", receipt: order.id, notes: { feol_order_id: order.id } })
  });
  const razorpay = await razorpayResponse.json();
  if (!razorpayResponse.ok) {
    await supabase(env, `orders?id=eq.${order.id}`, { method: "PATCH", body: JSON.stringify({ payment_status: "failed", order_status: "payment_error" }) });
    return json({ error: "Payment provider could not create the order.", details: razorpay.error?.description || "Please try again." }, 502);
  }
  await supabase(env, `orders?id=eq.${order.id}`, { method: "PATCH", body: JSON.stringify({ razorpay_order_id: razorpay.id }) });
  return json({ order_id: order.id, razorpay_order_id: razorpay.id, amount: total, currency: "INR", key_id: env.RAZORPAY_KEY_ID });
}

async function verifyPayment(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in is required." }, 401);
  const body = await request.json();
  const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};
  if (![order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature].every((v) => typeof v === "string" && v.length < 200)) {
    return json({ error: "Missing payment verification fields." }, 400);
  }
  const expected = await hmac(env.RAZORPAY_KEY_SECRET, `${razorpay_order_id}|${razorpay_payment_id}`);
  if (!await safeEqual(expected, razorpay_signature)) return json({ error: "Payment signature is invalid." }, 400);
  const rows = await supabase(env, `orders?id=eq.${encodeURIComponent(order_id)}&user_id=eq.${encodeURIComponent(user.id)}&razorpay_order_id=eq.${encodeURIComponent(razorpay_order_id)}&select=id,payment_status`);
  if (!rows.length) return json({ error: "Order not found." }, 404);
  if (rows[0].payment_status === "paid") return json({ ok: true, order_id, already_verified: true });
  await supabase(env, `orders?id=eq.${encodeURIComponent(order_id)}`, {
    method: "PATCH", body: JSON.stringify({ payment_status: "paid", order_status: "confirmed" })
  });
  return json({ ok: true, order_id });
}

async function razorpayWebhook(request, env) {
  const raw = await request.text();
  const signature = request.headers.get("X-Razorpay-Signature") || "";
  const expected = await hmac(env.RAZORPAY_WEBHOOK_SECRET, raw);
  if (!await safeEqual(expected, signature)) return json({ error: "Invalid webhook signature." }, 400);
  const event = JSON.parse(raw);
  if (event.event === "payment.captured" || event.event === "order.paid") {
    const payment = event.payload?.payment?.entity;
    const orderId = payment?.order_id || event.payload?.order?.entity?.id;
    if (orderId) await supabase(env, `orders?razorpay_order_id=eq.${encodeURIComponent(orderId)}`, {
      method: "PATCH", body: JSON.stringify({ payment_status: "paid", order_status: "confirmed" })
    });
  }
  if (event.event === "payment.failed") {
    const orderId = event.payload?.payment?.entity?.order_id;
    if (orderId) await supabase(env, `orders?razorpay_order_id=eq.${encodeURIComponent(orderId)}&payment_status=eq.pending`, {
      method: "PATCH", body: JSON.stringify({ payment_status: "failed", order_status: "payment_failed" })
    });
  }
  return json({ received: true });
}


async function isAdmin(request, env) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  return Boolean(env.FEOL_ADMIN_TOKEN && token && await safeEqual(token, env.FEOL_ADMIN_TOKEN));
}

async function shiprocketToken(env) {
  const response = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD })
  });
  const data = await response.json();
  if (!response.ok || !data.token) throw new Error("Shiprocket authentication failed.");
  return data.token;
}

async function getShiprocketRates(env, deliveryPostcode, cod, declaredValue) {
  if (!/^\d{6}$/.test(String(env.SHIPROCKET_PICKUP_POSTCODE || ""))) {
    throw new Error("Configure SHIPROCKET_PICKUP_POSTCODE with the registered pickup PIN code.");
  }
  const token = await shiprocketToken(env);
  const params = new URLSearchParams({
    pickup_postcode: String(env.SHIPROCKET_PICKUP_POSTCODE),
    delivery_postcode: String(deliveryPostcode),
    cod: String(cod ? 1 : 0),
    weight: String(Number(env.PARCEL_WEIGHT_KG || 0.5)),
    length: String(Number(env.PARCEL_LENGTH_CM || 20)),
    breadth: String(Number(env.PARCEL_BREADTH_CM || 15)),
    height: String(Number(env.PARCEL_HEIGHT_CM || 10)),
    declared_value: String(Math.max(1, Math.round(Number(declaredValue) || 1)))
  });
  const response = await fetch(`https://apiv2.shiprocket.in/v1/external/courier/serviceability/?${params}`, {
    headers: { authorization: `Bearer ${token}` }
  });
  const data = await response.json();
  if (!response.ok) throw new Error("Shiprocket could not calculate delivery rates.");
  const options = (data.data?.available_courier_companies || [])
    .filter((item) => item && item.blocked !== 1)
    .map((item) => ({
      courier_name: item.courier_name,
      rate: Number(item.rate ?? item.cost ?? item.freight_charge),
      estimated_days: item.estimated_delivery_days || null,
      courier_company_id: item.courier_company_id
    }))
    .filter((item) => Number.isFinite(item.rate) && item.rate >= 0)
    .sort((a, b) => a.rate - b.rate);
  return { options, currency: data.currency || "INR" };
}

async function quoteShipping(request, env) {
  const input = await request.json();
  const pin = String(input?.delivery_postcode || "");
  const cod = input?.cod === true;
  const value = Number(input?.declared_value || 1);
  if (!/^\d{6}$/.test(pin) || !Number.isFinite(value) || value < 1 || value > 10000000) {
    return json({ error: "Enter a valid 6-digit delivery PIN code and order value." }, 400);
  }
  const quote = await getShiprocketRates(env, pin, cod, value);
  if (!quote.options.length) return json({ serviceable: false, options: [], error: "No courier is available for this PIN code." }, 200);
  return json({ serviceable: true, options: quote.options, currency: quote.currency, selected: quote.options[0] });
}

async function createShipment(request, env) {
  if (!await isAdmin(request, env)) return json({ error: "Admin authorization required." }, 401);
  const { order_id } = await request.json();
  if (typeof order_id !== "string" || order_id.length > 80) return json({ error: "Valid order_id is required." }, 400);
  const orders = await supabase(env, `orders?id=eq.${encodeURIComponent(order_id)}&select=*`);
  const order = orders[0];
  if (!order) return json({ error: "Order not found." }, 404);
  if (order.payment_status !== "paid" && order.payment_method !== "cod") return json({ error: "Only paid or COD orders can be shipped." }, 409);
  if (order.shiprocket_shipment_id) return json({ error: "Shipment already created.", shipment_id: order.shiprocket_shipment_id }, 409);
  const items = await supabase(env, `order_items?order_id=eq.${encodeURIComponent(order_id)}&select=*`);
  if (!items.length) return json({ error: "Order has no items." }, 409);
  const address = order.address || {};
  const required = ["city", "state", "postal_code"];
  if (!address.line1 || required.some((key) => !address[key]) || !order.phone || !order.customer_name) {
    return json({ error: "Order is missing a complete shipping address or customer details." }, 422);
  }
  const token = await shiprocketToken(env);
  const payload = {
    order_id: order.id,
    order_date: new Date(order.created_at || Date.now()).toISOString().slice(0, 19).replace("T", " "),
    pickup_location: env.SHIPROCKET_PICKUP_LOCATION,
    billing_customer_name: order.customer_name,
    billing_last_name: address.last_name || "",
    billing_address: address.line1,
    billing_address_2: address.line2 || "",
    billing_city: address.city,
    billing_pincode: String(address.postal_code),
    billing_state: address.state,
    billing_country: address.country || "India",
    billing_email: order.email || "orders@feol.in",
    billing_phone: order.phone,
    shipping_is_billing: true,
    order_items: items.map((item) => ({
      name: item.product_name,
      sku: item.product_id,
      units: item.quantity,
      selling_price: (item.unit_price_paise / 100).toFixed(2)
    })),
    payment_method: order.payment_method === "cod" ? "COD" : "Prepaid",
    sub_total: (order.subtotal_paise / 100).toFixed(2),
    length: Number(env.PARCEL_LENGTH_CM || 20),
    breadth: Number(env.PARCEL_BREADTH_CM || 15),
    height: Number(env.PARCEL_HEIGHT_CM || 8),
    weight: Number(env.PARCEL_WEIGHT_KG || 0.5)
  };
  if (!payload.pickup_location) return json({ error: "Configure SHIPROCKET_PICKUP_LOCATION first." }, 503);
  const response = await fetch("https://apiv2.shiprocket.in/v1/external/orders/create/adhoc", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok || !result.shipment_id) {
    return json({ error: "Shiprocket could not create the shipment.", details: result.message || result.errors || "Provider error" }, 502);
  }
  await supabase(env, `orders?id=eq.${encodeURIComponent(order_id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      shiprocket_order_id: String(result.order_id || ""),
      shiprocket_shipment_id: String(result.shipment_id),
      order_status: "shipment_created"
    })
  });
  return json({ ok: true, order_id, shiprocket_order_id: result.order_id, shipment_id: result.shipment_id, status: result.status || "created" });
}

async function trackShipment(request, env, orderId) {
  const user = await currentUser(request, env);
  const admin = await isAdmin(request, env);
  if (!user && !admin) return json({ error: "Sign in is required." }, 401);
  const filter = admin ? "" : `&user_id=eq.${encodeURIComponent(user.id)}`;
  const orders = await supabase(env, `orders?id=eq.${encodeURIComponent(orderId)}${filter}&select=id,user_id,shiprocket_shipment_id,tracking_url,order_status`);
  const order = orders[0];
  if (!order) return json({ error: "Order not found." }, 404);
  if (!order.shiprocket_shipment_id) return json({ order_id: order.id, status: order.order_status, tracking: null });
  const token = await shiprocketToken(env);
  const response = await fetch(`https://apiv2.shiprocket.in/v1/external/courier/track/shipment/${encodeURIComponent(order.shiprocket_shipment_id)}`, {
    headers: { authorization: `Bearer ${token}` }
  });
  const data = await response.json();
  if (!response.ok) return json({ error: "Unable to retrieve shipment tracking." }, 502);
  return json({ order_id: order.id, status: order.order_status, tracking: data });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }), origin, env);
    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return cors(json({ ok: true, service: "feol-api", environment: env.APP_ENV || "development" }), origin, env);
      }
      if (url.pathname === "/api/payments/create-order" && request.method === "POST") return cors(await createPaymentOrder(request, env), origin, env);
      if (url.pathname === "/api/payments/verify" && request.method === "POST") return cors(await verifyPayment(request, env), origin, env);
      if (url.pathname === "/api/payments/webhook" && request.method === "POST") return cors(await razorpayWebhook(request, env), origin, env);
      if (url.pathname === "/api/shipping/quote" && request.method === "POST") return cors(await quoteShipping(request, env), origin, env);
      if (url.pathname === "/api/shipping/create" && request.method === "POST") return cors(await createShipment(request, env), origin, env);
      const trackingMatch = url.pathname.match(/^\/api\/shipping\/track\/([^/]+)$/);
      if (trackingMatch && request.method === "GET") return cors(await trackShipment(request, env, decodeURIComponent(trackingMatch[1])), origin, env);
      return cors(json({ error: "Not found" }, 404), origin, env);
    } catch (error) {
      return cors(json({ error: "The request could not be completed.", detail: env.APP_ENV === "development" ? error.message : undefined }, 500), origin, env);
    }
  }
};
