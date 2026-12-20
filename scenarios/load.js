// Load: expected peak traffic. Ramp to the target number of shoppers, hold, and
// ramp down, checking every endpoint against its SLO. Fails the build on breach.
import { SLO_THRESHOLDS, SUMMARY_TREND_STATS } from "../lib/config.js";
import { resetData } from "../lib/api.js";
import { shopperJourney } from "../lib/journeys.js";
import { makeSummary } from "../lib/summary.js";

const TARGET = Number(__ENV.TARGET_VUS || 50);
const HOLD = __ENV.HOLD || "1m";

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  scenarios: {
    shoppers: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: TARGET }, // ramp up
        { duration: HOLD, target: TARGET }, // steady state
        { duration: "15s", target: 0 }, // ramp down
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: SLO_THRESHOLDS,
};

export function setup() {
  resetData();
}

export default function () {
  shopperJourney();
}

export const handleSummary = makeSummary("load");
