// Shared settings. Override with environment variables, e.g.
//   k6 run -e BASE_URL=https://staging.example.com scenarios/load.js
// No default on purpose: a guessed localhost port could be some other app.
// scripts/run-local.sh starts the demo app on a free port and passes BASE_URL.
if (!__ENV.BASE_URL) throw new Error("Set BASE_URL, e.g. k6 run -e BASE_URL=http://localhost:3000 scenarios/smoke.js, or use scripts/run-local.sh");
export const BASE_URL = __ENV.BASE_URL;

// Seeded demo accounts in the local QuickCart app. Real runs read these from secrets.
export const USERS = [
  { email: "alex@quickcart.test", password: __ENV.QC_PASSWORD || "Passw0rd!" },
  { email: "sam@quickcart.test", password: __ENV.QC_PASSWORD || "Passw0rd!" },
];

// Service-level objectives shared by every scenario. Each endpoint gets its own
// latency budget, so a slow checkout can't hide behind fast catalogue reads.
export const SLO_THRESHOLDS = {
  http_req_failed: ["rate<0.01"], // < 1% errors
  checks: ["rate>0.99"],
  "http_req_duration{name:login}": ["p(95)<300"],
  "http_req_duration{name:list_products}": ["p(95)<200", "p(99)<400"],
  "http_req_duration{name:get_product}": ["p(95)<200"],
  "http_req_duration{name:create_order}": ["p(95)<400"],
  "http_req_duration{name:get_order}": ["p(95)<200"],
  checkout_journey_duration: ["p(95)<1500"],
};

// Percentiles reported in the end-of-test summary (k6 omits p99 by default).
export const SUMMARY_TREND_STATS = ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"];
