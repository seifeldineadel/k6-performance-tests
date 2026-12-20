import http from "k6/http";
import { check, fail } from "k6";
import { BASE_URL } from "./config.js";

const JSON_HEADERS = { "Content-Type": "application/json" };
const auth = (token) => ({ ...JSON_HEADERS, Authorization: `Bearer ${token}` });

// Every request carries a `name` tag. Thresholds and results group by it, and
// URLs with ids (/api/orders/<uuid>) don't explode into thousands of series.

export function login(user) {
  const res = http.post(`${BASE_URL}/api/login`, JSON.stringify(user), {
    headers: JSON_HEADERS,
    tags: { name: "login" },
  });
  const ok = check(res, {
    "login: status 200": (r) => r.status === 200,
    "login: has token": (r) => !!r.json("token"),
  });
  if (!ok) fail(`login failed for ${user.email}: ${res.status} ${res.body}`);
  return res.json("token");
}

export function listProducts(q = "") {
  const res = http.get(`${BASE_URL}/api/products?q=${encodeURIComponent(q)}`, { tags: { name: "list_products" } });
  check(res, {
    "products: status 200": (r) => r.status === 200,
    "products: total matches items": (r) => r.json("total") === r.json("items").length,
  });
  return res.json("items") || [];
}

export function getProduct(id) {
  const res = http.get(`${BASE_URL}/api/products/${id}`, { tags: { name: "get_product" } });
  check(res, { "product: status 200": (r) => r.status === 200 });
  return res.json();
}

export function createOrder(token, items) {
  const res = http.post(`${BASE_URL}/api/orders`, JSON.stringify({ items }), {
    headers: auth(token),
    tags: { name: "create_order" },
    // 409 (out of stock) is a valid business outcome under load, not a failure.
    responseCallback: http.expectedStatuses(201, 409),
  });
  check(res, {
    "order: created or out of stock": (r) => r.status === 201 || r.status === 409,
    "order: total is positive when created": (r) => r.status !== 201 || r.json("total") > 0,
  });
  return res;
}

export function getOrder(token, id) {
  const res = http.get(`${BASE_URL}/api/orders/${id}`, { headers: auth(token), tags: { name: "get_order" } });
  check(res, { "get order: status 200": (r) => r.status === 200 });
  return res;
}

export function resetData() {
  const res = http.post(`${BASE_URL}/api/test/reset`, null, { tags: { name: "reset" } });
  if (res.status !== 200 && res.status !== 404) fail(`reset failed: ${res.status}`);
}
