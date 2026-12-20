// Spike: a flash sale. Traffic jumps from a trickle to 10x in seconds, holds
// briefly, then drops. Checks the service survives the jump and recovers,
// rather than how fast it is at steady state.
import { SUMMARY_TREND_STATS } from "../lib/config.js";
import { resetData } from "../lib/api.js";
import { shopperJourney, checkoutJourney } from "../lib/journeys.js";
import { makeSummary } from "../lib/summary.js";

const BASE = Number(__ENV.BASE_VUS || 10);

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  scenarios: {
    flash_sale: {
      executor: "ramping-vus",
      startVUs: BASE,
      stages: [
        { duration: "20s", target: BASE }, // normal traffic
        { duration: "5s", target: BASE * 10 }, // spike
        { duration: "30s", target: BASE * 10 }, // hold
        { duration: "5s", target: BASE }, // drop
        { duration: "20s", target: BASE }, // recovery: latency should return to normal
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.02"],
    checks: ["rate>0.98"],
    "http_req_duration{name:list_products}": ["p(95)<800"],
    "http_req_duration{name:get_product}": ["p(95)<800"],
    "http_req_duration{name:login}": ["p(95)<1000"],
    "http_req_duration{name:create_order}": ["p(95)<1200"],
    "http_req_duration{name:get_order}": ["p(95)<800"],
  },
};

export function setup() {
  resetData();
}

export default function () {
  // During a sale, more visitors buy.
  if (Math.random() < 0.5) checkoutJourney();
  else shopperJourney();
}

export const handleSummary = makeSummary("spike");
