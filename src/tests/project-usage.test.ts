import { expect, test } from "bun:test";

import {
	calculateMetrics,
	type UsageSnapshot,
} from "@/features/service-usage/server/calculate-metrics";
import { rangeView } from "@/features/service-usage/server/date-range";
import {
	historyDays,
	projectUsage,
} from "@/features/service-usage/server/project-usage";
import { reconcileRows } from "@/features/service-usage/server/reconcile-service-usage";
import {
	serviceRegions,
	services,
} from "@/features/service-usage/shared/constants";
import type { UsageFilters } from "@/features/service-usage/shared/usage-filters";
import type { UsageResponse } from "@/features/service-usage/shared/usage-response";

const dates = Array.from({ length: 10 }, (_, i) =>
	new Date(Date.UTC(2024, 1, 22 + i)).toISOString().slice(0, 10),
);
const rows = dates.flatMap((date, i) =>
	services.map(service => ({
		date,
		service,
		region: serviceRegions[service],
		requests: 100 + i,
		errors: service === "ledger" || service === "search" ? i : 0,
		p95_ms: i + 10,
		cost_usd: 123456,
	})),
);
const fixture = (input: unknown[] = rows): UsageSnapshot =>
	calculateMetrics(reconcileRows(input));
const project = (
	snapshot: UsageSnapshot,
	filters: UsageFilters,
): UsageResponse => {
	const response = projectUsage(snapshot, filters);
	if ("error" in response) throw new Error(response.error);
	return response;
};
const latest = { service: null, from: null, to: null };
const twoDays = { service: null, from: dates[8], to: dates[9] };
const combined = { ...twoDays, service: "ledger" } as const;
const cases: UsageFilters[] = [
	latest,
	{ ...latest, service: "ledger" },
	twoDays,
	combined,
];

for (const filters of cases) {
	test(`projects ${filters.service ?? "fleet"} for ${filters.from ?? "latest"} with aligned trends`, () => {
		const snapshot = fixture();
		const before = structuredClone(snapshot);
		const result = project(snapshot, filters);
		const view = rangeView(snapshot, filters);
		if (!view) throw new Error("Expected valid range");
		const selected = view.services.find(
			row => row.service === filters.service,
		);
		const active = selected ?? view.fleet;
		expect(result.filters).toEqual(filters);
		expect(result.bounds).toEqual({ from: dates[0], to: dates[9] });
		expect(result.summary.current).toEqual(active.current);
		expect(result.summary.comparison).toEqual(active.comparison);
		expect(result.summary.selected).toEqual(
			selected
				? {
						service: "ledger",
						region: serviceRegions.ledger,
						p95Ms: 19,
					}
				: null,
		);
		expect(result.history).toEqual(historyDays(view.fleet, selected));
		expect(result.history).toHaveLength(filters.from ? 2 : 10);
		expect(result.period.comparisonIssue).toBeNull();
		if (!view.fleet.ranking) throw new Error("Expected a complete fleet");
		expect(result.rows.map(row => row.service)).toEqual(view.fleet.ranking);
		expect(result.fleet.leader?.services).toEqual(["ledger", "search"]);
		expect(result.fleet.largestRateIncrease?.services).toEqual([
			"ledger",
			"search",
		]);
		for (const row of result.rows) {
			const original = view.services.find(
				item => item.service === row.service,
			);
			if (!original) throw new Error("Unexpected service");
			expect(row.trend).toEqual(
				original.daily.map(
					day => day.metrics?.errorRatePercent ?? null,
				),
			);
			expect(row.trend).toHaveLength(result.history.length);
		}
		expect(snapshot).toEqual(before);
	});
}

test("serialized rows contain only compact summaries and rate trends", () => {
	const result = project(fixture(), combined);
	const json = JSON.stringify(result);
	expect(Object.keys(JSON.parse(json)).sort()).toEqual([
		"bounds",
		"filters",
		"fleet",
		"history",
		"period",
		"quality",
		"rows",
		"summary",
	]);
	for (const row of result.rows) {
		expect(Object.keys(row).sort()).toEqual([
			"comparison",
			"coverage",
			"current",
			"region",
			"service",
			"trend",
		]);
	}
	expect(json).not.toMatch(
		/"(daily|records|costUsd|cost_usd|inputRows|metrics)"|123456/,
	);
	expect(json.match(/"p95Ms"/g)).toHaveLength(1);
	expect(result.history.map(day => day.date)).toEqual(dates.slice(8));
});

test("latest and explicit last day use distinct comparison windows across leap day", () => {
	const source = fixture();
	const a = project(source, latest);
	const b = project(source, { ...twoDays, from: dates[9] });
	expect(a.summary.current).toEqual(b.summary.current);
	expect(a.period.mode).toBe("latest");
	expect(b.period.mode).toBe("range");
	expect(a.period.headline).toEqual(b.period.headline);
	expect(a.period.expectedBaseline).toEqual({ from: dates[2], to: dates[8] });
	expect(b.period.expectedBaseline).toEqual({ from: dates[8], to: dates[8] });
	expect(b.history).toHaveLength(1);
	expect(a.summary.coverage.expectedServiceDays).toBe(services.length);
	expect(a.quality.expectedServiceDays).toBe(services.length * 10);
});

test("baseline gaps are scoped and excluded from displayed quality", () => {
	const source = fixture(
		rows.filter(row => row.service !== "search" || row.date !== dates[7]),
	);
	const fleet = project(source, twoDays);
	expect(fleet.summary.comparison).toBeNull();
	expect(fleet.period.comparisonIssue).toMatchObject({
		service: "search",
		date: dates[7],
	});
	expect(fleet.quality.missing).toEqual([]);
	expect(fleet.fleet.rankingAvailable).toBe(true);
	const individual = project(source, combined);
	expect(individual.summary.comparison).not.toBeNull();
	expect(individual.period.comparisonIssue).toBeNull();
	expect(individual.fleet).toEqual(fleet.fleet);
});

test("partial coverage suppresses rankings without losing complete service comparisons", () => {
	const source = fixture(
		rows.filter(row => row.service !== "search" || row.date < dates[8]),
	);
	const fleet = project(source, twoDays);
	expect(fleet.fleet.coverage).toEqual({
		observedServiceDays: 14,
		expectedServiceDays: 16,
	});
	expect(fleet.summary.current?.requests).toBe(7 * (108 + 109));
	expect(fleet.fleet.rankingAvailable).toBe(false);
	expect(fleet.rows.map(row => row.service)).toEqual(services);
	expect(fleet.history.every(day => day.requests === null)).toBe(true);
	expect(project(source, combined).summary.comparison).not.toBeNull();
	const absent = project(source, { ...twoDays, service: "search" });
	expect(absent.summary.current).toBeNull();
	expect(absent.summary.selected?.p95Ms).toBeNull();
	expect(
		absent.history.every(day => day.reason === "No service observation."),
	).toBe(true);
	expect(absent.rows.find(row => row.service === "search")?.trend).toEqual([
		null,
		null,
	]);
});

test("missing final latency, zero traffic and absent observations remain distinct", () => {
	const source = fixture(
		rows.map(row =>
			row.service === "ledger" && row.date === dates[9]
				? { ...row, requests: 0, errors: 0, p95_ms: null }
				: row,
		),
	);
	const result = project(source, combined);
	expect(result.summary.selected?.p95Ms).toBeNull();
	expect(result.history[1]).toMatchObject({
		requests: 0,
		errors: 0,
		errorRate: null,
	});
	expect(result.rows.find(row => row.service === "ledger")?.trend).toEqual([
		(100 * 8) / 108,
		null,
	]);
	expect(result.quality.warnings).toHaveLength(1);
	const gap = fixture(rows.filter(row => row.date !== dates[5]));
	expect(
		project(gap, { service: null, from: dates[5], to: dates[5] }).summary
			.current,
	).toBeNull();
});

test("rejects invalid bounds and explains a short baseline without inventing dates", () => {
	const source = fixture([
		...rows,
		{ service: "private-label", date: "invalid" },
	]);
	expect(projectUsage(source, { ...twoDays, from: "2024-02-21" })).toEqual({
		error: "Invalid filters",
		fields: ["range"],
	});
	const first = project(source, {
		service: null,
		from: dates[0],
		to: dates[1],
	});
	expect(first.period.baselineDates).toEqual([]);
	expect(first.period.expectedBaseline).toEqual({
		from: "2024-02-20",
		to: "2024-02-21",
	});
	expect(first.period.comparisonIssue?.date).toBe("2024-02-20");
	expect(first.quality.dropped).toEqual([]);
	const full = project(source, latest);
	expect(full.quality.dropped).toHaveLength(1);
	expect(JSON.stringify(full)).not.toContain("private-label");
});
