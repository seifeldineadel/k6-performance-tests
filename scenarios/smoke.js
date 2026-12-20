// Smoke: 1 virtual user for 30 s. Proves the script and environment work
// before spending time on bigger tests. Runs on every pull request.
import { SLO_THRESHOLDS, SUMMARY_TREND_STATS } from "../lib/config.js";
import { resetData } from "../lib/api.js";
import { shopperJourney, checkoutJourney } from "../lib/journeys.js";
import { makeSummary } from "../lib/summary.js";

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  vus: 1,
  duration: __ENV.DURATION || "30s",
  thresholds: SLO_THRESHOLDS,
};

export function setup() {
  resetData();
}

export default function () {
  shopperJourney();
  checkoutJourney(); // always exercise the write path at least once per iteration
}

export const handleSummary = makeSummary("smoke");
