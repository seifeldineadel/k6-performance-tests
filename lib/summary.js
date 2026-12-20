// Custom end-of-test summary (no network imports, so it runs offline). Prints and writes
// results/<scenario>.json (machine-readable) and results/<scenario>.md
// (a table for the CI job summary or a pull request comment).

const fmt = (v) => (v === undefined ? "–" : v.toFixed(1));

export function makeSummary(scenario) {
  return function handleSummary(data) {
    const m = data.metrics;
    const rows = Object.keys(m)
      .filter((k) => k.startsWith("http_req_duration{name:"))
      .sort()
      .map((k) => {
        const v = m[k].values;
        const name = k.slice("http_req_duration{name:".length, -1);
        return `| ${name} | ${fmt(v.med)} | ${fmt(v["p(95)"])} | ${fmt(v["p(99)"])} | ${fmt(v.max)} |`;
      });

    const failedThresholds = Object.entries(m)
      .filter(([, metric]) => metric.thresholds && Object.values(metric.thresholds).some((t) => !t.ok))
      .map(([name]) => name);

    const iterations = m.iterations?.values.count ?? 0;
    const reqs = m.http_reqs?.values;
    const md = [
      `## k6 ${scenario} results`,
      ``,
      `${failedThresholds.length ? "❌ Thresholds failed: " + failedThresholds.join(", ") : "✅ All thresholds passed"}`,
      ``,
      `- Requests: ${reqs?.count ?? 0} (${fmt(reqs?.rate)}/s), error rate ${((m.http_req_failed?.values.rate ?? 0) * 100).toFixed(2)}%`,
      `- Iterations: ${iterations}, checks passed ${((m.checks?.values.rate ?? 0) * 100).toFixed(2)}%`,
      m.orders_created ? `- Orders created: ${m.orders_created.values.count}` : "",
      m.checkout_journey_duration ? `- Checkout journey p95: ${fmt(m.checkout_journey_duration.values["p(95)"])} ms` : "",
      ``,
      `| Endpoint | median ms | p95 ms | p99 ms | max ms |`,
      `|---|---|---|---|---|`,
      ...rows,
    ]
      .filter((l) => l !== "")
      .join("\n");

    return {
      stdout: md + "\n",
      [`results/${scenario}.json`]: JSON.stringify(data, null, 2),
      [`results/${scenario}.md`]: md + "\n",
    };
  };
}
