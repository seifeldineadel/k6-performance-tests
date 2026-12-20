// Stress: keep raising the arrival rate (requests start on schedule whether or
// not the server keeps up) to find where latency and errors break the SLO.
// Stops early once errors pass 5%, so the breaking point is recorded without
// hammering a dead service.
import { SUMMARY_TREND_STATS } from "../lib/config.js";
import { resetData } from "../lib/api.js";
import { shopperJourney } from "../lib/journeys.js";
import { makeSummary } from "../lib/summary.js";

const PEAK = Number(__ENV.PEAK_RATE || 200); // journeys started per second at the top step

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  scenarios: {
    rising_arrivals: {
      executor: "ramping-arrival-rate",
      startRate: 10,
      timeUnit: "1s",
      preAllocatedVUs: 50,
      maxVUs: 400,
      stages: [
        { duration: "30s", target: Math.round(PEAK * 0.25) },
        { duration: "30s", target: Math.round(PEAK * 0.5) },
        { duration: "30s", target: Math.round(PEAK * 0.75) },
        { duration: "30s", target: PEAK },
        { duration: "15s", target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: [{ threshold: "rate<0.05", abortOnFail: true, delayAbortEval: "10s" }],
    "http_req_duration{name:list_products}": ["p(95)<1000"],
    "http_req_duration{name:get_product}": ["p(95)<1000"],
    "http_req_duration{name:login}": ["p(95)<1500"],
    "http_req_duration{name:create_order}": ["p(95)<1500"],
    "http_req_duration{name:get_order}": ["p(95)<1000"],
    dropped_iterations: ["count<100"], // the load generator itself must keep up
  },
};

export function setup() {
  resetData();
}

export default function () {
  shopperJourney();
}

export const handleSummary = makeSummary("stress");
