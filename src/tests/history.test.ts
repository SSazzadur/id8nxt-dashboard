import { expect, test } from "bun:test";

import { calculateMetrics } from "@/features/service-usage/server/calculate-metrics";
import { historyDays } from "@/features/service-usage/server/project-usage";
import { reconcileRows } from "@/features/service-usage/server/reconcile-service-usage";
import {
	serviceRegions,
	services,
} from "@/features/service-usage/shared/constants";

const fixture = (date: string, requests: number, errors: number) =>
	services.map(service => ({
		date,
		service,
		region: serviceRegions[service],
		requests,
		errors,
		p95_ms: 10,
		cost_usd: 1,
	}));

test("a gap breaks the fleet and affected service history only", () => {
	const data = calculateMetrics(
		reconcileRows([
			...fixture("2025-01-01", 100, 1),
			...fixture("2025-01-02", 100, 0).filter(
				row => row.service !== "ledger",
			),
			...fixture("2025-01-03", 300, 1),
		]),
	);
	const fleet = historyDays(data.fleet);
	expect(fleet[1]).toMatchObject({
		requests: null,
		errors: null,
		errorRate: null,
		reason: expect.stringContaining("7 of 8"),
	});
	expect(fleet.at(-1)?.errorRate).toBe(data.fleet.current.errorRatePercent);
	for (const service of data.services) {
		const days = historyDays(data.fleet, service);
		expect(days[1].errorRate).toBe(service.service === "ledger" ? null : 0);
		expect(days[1].date).toBe("2025-01-02");
		expect(days.at(-1)?.errorRate).toBe(service.current?.errorRatePercent);
	}
});

test("zero traffic keeps reported counts without plotting a zero rate", () => {
	const data = calculateMetrics(reconcileRows(fixture("2025-01-01", 0, 0)));
	expect(historyDays(data.fleet)[0]).toMatchObject({
		requests: 0,
		errors: 0,
		errorRate: null,
		reason: expect.stringContaining("No requests"),
	});
});
