import { expect, test } from "bun:test";

import {
	calculateMetrics,
	type UsageSnapshot,
} from "@/features/service-usage/server/calculate-metrics";
import { reconcileRows } from "@/features/service-usage/server/reconcile-service-usage";
import {
	services,
	serviceRegions,
	type Service,
} from "@/features/service-usage/shared/constants";

const dates = Array.from({ length: 9 }, (_, index) => `2024-03-0${index + 1}`);
const rows = dates.flatMap(date =>
	services.map(service => ({
		date,
		service,
		region: serviceRegions[service],
		requests: 10,
		errors: 0,
		p95_ms: 15,
		cost_usd: 1,
	})),
);

const calculate = (input: unknown[]): UsageSnapshot =>
	calculateMetrics(reconcileRows(input));
const summary = (
	result: UsageSnapshot,
	service: Service,
): UsageSnapshot["services"][number] => {
	const match = result.services.find(item => item.service === service);
	if (!match) throw new Error(`Missing summary for ${service}`);
	return match;
};

test("pools unequal volumes and excludes both the reporting day and older history", () => {
	const input = rows.map(row => {
		if (row.service !== "ledger") return row;
		if (row.date === dates[0])
			return { ...row, requests: 500, errors: 500 };
		if (row.date === dates[1]) return { ...row, requests: 80, errors: 7 };
		if (row.date === dates[8]) return { ...row, requests: 40, errors: 4 };
		return row;
	});
	const result = calculate(input);
	expect(result.reportingDate).toBe("2024-03-09");
	expect(result.baselineDates).toEqual(dates.slice(1, 8));
	expect(summary(result, "ledger").comparison).toEqual({
		baseline: { requests: 20, errors: 1, errorRatePercent: 5 },
		change: { requests: 20, errors: 3, errorRatePoints: 5 },
	});
	expect(result.fleet.current).toEqual({
		requests: 110,
		errors: 4,
		errorRatePercent: 400 / 110,
	});
	expect(result.fleet.comparison?.baseline).toEqual({
		requests: 90,
		errors: 1,
		errorRatePercent: 700 / 630,
	});
	expect(result.fleet.comparison?.change.errorRatePoints).toBeCloseTo(
		400 / 110 - 700 / 630,
		10,
	);
	expect(summary(result, "ledger").daily[8].p95Ms).toBe(15);
	expect(result.fleet.daily[8]).not.toHaveProperty("p95Ms");
});

test("distinguishes zero traffic from zero errors and keeps count comparisons", () => {
	const result = calculate(
		rows.map(row =>
			row.date === dates[8] ? { ...row, requests: 0 } : row,
		),
	);
	expect(result.fleet.current.errorRatePercent).toBeNull();
	expect(result.fleet.comparison?.baseline.errorRatePercent).toBe(0);
	expect(result.fleet.comparison?.change).toEqual({
		requests: -80,
		errors: 0,
		errorRatePoints: null,
	});
	expect(result.fleet.leader).toBeNull();
	const idle = calculate(
		rows.map(row =>
			row.date === dates[8] ? row : { ...row, requests: 0 },
		),
	);
	expect(idle.fleet.current.errorRatePercent).toBe(0);
	expect(idle.fleet.comparison?.baseline.errorRatePercent).toBeNull();
	expect(idle.fleet.comparison?.change.errorRatePoints).toBeNull();
	expect(idle.fleet.leader).toBeNull();
});

test("keeps the latest date for missing services and limits partial totals to the summary", () => {
	const result = calculate(
		rows
			.filter(row => row.date !== dates[8] || row.service !== "search")
			.map(row => ({ ...row, errors: 1 })),
	);
	expect(result.reportingDate).toBe(dates[8]);
	expect(result.fleet).toMatchObject({
		current: { requests: 70, errors: 7 },
		reportingServices: 7,
		expectedServices: 8,
		comparison: null,
		ranking: null,
		leader: null,
	});
	expect(result.fleet.daily[8].metrics).toBeNull();
	expect(summary(result, "search")).toMatchObject({
		current: null,
		comparison: null,
	});
	expect(summary(result, "search").daily[8]).toEqual({
		date: dates[8],
		metrics: null,
		p95Ms: null,
	});
	expect(summary(result, "ledger").comparison).not.toBeNull();
});

test("does not replace a missing baseline entry with older data", () => {
	const result = calculate(
		rows.filter(row => row.date !== dates[1] || row.service !== "ledger"),
	);
	expect(result.fleet.daily[1]).toEqual({
		date: dates[1],
		reportingServices: 7,
		metrics: null,
	});
	expect(result.fleet.comparison).toBeNull();
	expect(summary(result, "ledger").comparison).toBeNull();
	expect(summary(result, "search").comparison).not.toBeNull();
	expect(
		calculate(rows.filter(row => row.date !== dates[0])).fleet.comparison,
	).not.toBeNull();
	expect(
		calculate(rows.filter(row => row.date > dates[1])).fleet.comparison,
	).toBeNull();
});

test("keeps entirely absent days in every series", () => {
	const result = calculate(rows.filter(row => row.date !== dates[4]));
	expect(result.fleet.daily.map(day => day.date)).toEqual(dates);
	expect(result.fleet.daily[4].reportingServices).toBe(0);
	for (const item of result.services) {
		expect(item.daily[4].metrics).toBeNull();
		expect(item.comparison).toBeNull();
	}
});

test("ranks latest errors independently of input order and reports each tied leader's share", () => {
	const input = rows.map(row => {
		if (row.date !== dates[8]) return { ...row, errors: 10 };
		if (row.service === "reports") return { ...row, errors: 6 };
		if (row.service === "ledger") return { ...row, errors: 2 };
		return row;
	});
	const result = calculate(input.reverse());
	expect(result.fleet.ranking?.slice(0, 3)).toEqual([
		"reports",
		"ledger",
		"auth-api",
	]);
	expect(result.fleet.leader).toEqual({
		services: ["reports"],
		errors: 6,
		fleetErrorSharePercentEach: 75,
	});
	const tied = calculate(
		input.map(row =>
			row.service === "ledger" ? { ...row, errors: 6 } : row,
		),
	);
	expect(tied.fleet.leader).toEqual({
		services: ["ledger", "reports"],
		errors: 6,
		fleetErrorSharePercentEach: 50,
	});
	expect(tied.fleet.ranking?.slice(0, 2)).toEqual(["ledger", "reports"]);
});

test("distinguishes a high steady error count from a smaller service getting worse", () => {
	const result = calculate(
		rows.map(row => {
			if (row.service === "ledger")
				return { ...row, requests: 1000, errors: 100 };
			if (row.service === "reports" && row.date === dates[8])
				return { ...row, errors: 1 };
			return row;
		}),
	);
	expect(result.fleet.leader?.services).toEqual(["ledger"]);
	expect(result.fleet.largestRateIncrease).toEqual({
		services: ["reports"],
		errorRatePoints: 10,
	});
});

test("reports all tied rate increases even when starting rates differ", () => {
	const input = rows.map(row => {
		const increase = row.date === dates[8] ? 1 : 0;
		if (row.service === "search")
			return { ...row, requests: 3, errors: 1 + increase };
		if (row.service === "ledger")
			return { ...row, requests: 3, errors: 2 + increase };
		return row;
	});
	const result = calculate(input.reverse());
	expect(result.fleet.largestRateIncrease?.services).toEqual([
		"ledger",
		"search",
	]);
	expect(result.fleet.largestRateIncrease?.errorRatePoints).toBeCloseTo(
		100 / 3,
	);
});

test("omits the rate finding when no rate rose or a comparison is missing", () => {
	const improved = rows.map(row => ({
		...row,
		errors: row.date === dates[8] ? 0 : 1,
	}));
	expect(calculate(improved).fleet.largestRateIncrease).toBeNull();
	expect(calculate(rows).fleet.largestRateIncrease).toBeNull();
	const rise = rows.map(row =>
		row.service === "ledger" && row.date === dates[8]
			? { ...row, errors: 1 }
			: row,
	);
	expect(calculate(rise).fleet.largestRateIncrease?.services).toEqual([
		"ledger",
	]);
	for (const date of [dates[2], dates[8]]) {
		const incomplete = rise.filter(
			row => row.service !== "search" || row.date !== date,
		);
		expect(calculate(incomplete).fleet.largestRateIncrease).toBeNull();
	}
	const idle = rise.map(row =>
		row.service === "search" ? { ...row, requests: 0 } : row,
	);
	expect(calculate(idle).fleet.largestRateIncrease).toBeNull();
});
