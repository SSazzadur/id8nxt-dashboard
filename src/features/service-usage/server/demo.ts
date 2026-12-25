import { services, regions, dayMs } from "../shared/constants";

const start = Date.UTC(2026, 5, 1);

const days = 30;

// Invented traffic makes a clean checkout repeatable without shipping private data.

export const createDemoRows = (): unknown[] => {
	const observations = [];

	for (let day = 0; day < days; day++) {
		const date = new Date(start + dayMs * day).toISOString().slice(0, 10);

		for (const [index, service] of services.entries()) {
			// Exercise the missing-day path in both the chart and comparisons.
			if (date === "2026-06-11" && service === "payments-api") {
				continue;
			}

			const dailyTraffic = 24000 + 13000 * index;
			const variation = 1 + 0.13 * Math.sin(day + index);
			const requests = Math.round(dailyTraffic * variation);

			const normalRate = 0.001 + index * 0.0003;
			const noise = 0.0006 * Math.cos(day * 2 + index);
			const increase =
				service === "notifications" ? Math.max(day - 21, 0) * 0.005 : 0;

			observations.push({
				date,
				service,
				region: regions[service],
				requests,
				errors: Math.round(requests * (normalRate + noise + increase)),
				p95_ms: 70 + index * 35 + day,
				cost_usd: 24 + index,
			});
		}
	}

	return observations;
};
