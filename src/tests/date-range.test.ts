import { expect, test } from "bun:test";

import { calendarDraft } from "@/features/service-usage/components/presentation";
import {
	calculateMetrics,
	type UsageSnapshot,
} from "@/features/service-usage/server/calculate-metrics";
import { rangeView } from "@/features/service-usage/server/date-range";
import { reconcileRows } from "@/features/service-usage/server/reconcile-service-usage";
import {
	services,
	serviceRegions,
} from "@/features/service-usage/shared/constants";

const dates = [
	"2024-02-27",
	"2024-02-28",
	"2024-02-29",
	"2024-03-01",
	"2024-03-02",
];
const rows = dates.flatMap((date, i) =>
	services.map(service => ({
		date,
		service,
		region: serviceRegions[service],
		requests: [100, 200, 10, 90, 500][i],
		errors: service === "ledger" ? [1, 2, 2, 1, 500][i] : 0,
		p95_ms: 10,
		cost_usd: 1,
	})),
);
const fixture = (input: typeof rows): UsageSnapshot =>
	calculateMetrics(reconcileRows(input));

test("opening the calendar keeps latest mode distinct from an explicit last day", () => {
	const last = dates[4];
	expect(calendarDraft({ from: null, to: null })).toBeUndefined();
	expect(calendarDraft({ from: last, to: last })).toEqual({
		from: new Date(last),
		to: new Date(last),
	});
	expect(calendarDraft({ from: dates[0], to: last })).toEqual({
		from: new Date(dates[0]),
		to: new Date(last),
	});
});

test("inclusive ranges pool unequal volumes and compare with the preceding equal window", () => {
	const source = fixture(rows);
	const result = rangeView(source, { from: dates[2], to: dates[3] });
	expect(result?.fleet.daily.map(day => day.date)).toEqual(dates.slice(2, 4));
	expect(result?.baselineDates).toEqual(dates.slice(0, 2));
	expect(result?.fleet.current).toEqual({
		requests: 800,
		errors: 3,
		errorRatePercent: 0.375,
	});
	const ledger = result?.services.find(row => row.service === "ledger");
	expect(ledger?.current).toEqual({
		requests: 100,
		errors: 3,
		errorRatePercent: 3,
	});
	expect(ledger?.comparison?.baseline.requests).toBe(300);
	expect(ledger?.comparison?.change.errorRatePoints).toBe(2);
	expect(result?.fleet.largestRateIncrease?.services).toEqual(["ledger"]);
	expect(source.fleet.daily).toHaveLength(5);
	expect(rangeView(source, { from: null, to: null })).toBe(source);
});

test("gaps limit rankings and comparisons to valid scopes and quality notes follow dates", () => {
	const source = fixture(
		rows.filter(row => row.service !== "search" || row.date !== dates[1]),
	);
	const partial = rangeView(source, { from: dates[0], to: dates[1] });
	expect(partial?.fleet.ranking).toBeNull();
	expect(partial?.fleet.reportingServices).toBe(7);
	expect(partial?.fleet.current.requests).toBe(2200);
	expect(partial?.quality.missing).toHaveLength(1);
	const next = rangeView(source, { from: dates[2], to: dates[3] });
	expect(next?.quality.missing).toHaveLength(0);
	expect(next?.fleet.comparison).toBeNull();
	expect(next?.fleet.largestRateIncrease).toBeNull();
	expect(
		next?.services.find(row => row.service === "ledger")?.comparison,
	).not.toBeNull();
	const one = rangeView(source, { from: dates[1], to: dates[1] });
	expect(
		one?.services.find(row => row.service === "search")?.current,
	).toBeNull();
});

test("preserves zero traffic, handles short history and rejects invalid URL bounds", () => {
	const source = fixture(
		rows.map(row => ({ ...row, requests: 0, errors: 0 })),
	);
	const result = rangeView(source, { from: dates[0], to: dates[4] });
	expect(result?.fleet.current.errorRatePercent).toBeNull();
	expect(result?.fleet.comparison).toBeNull();
	expect(result?.fleet.leader).toBeNull();
	for (const from of [null, "2024-02-30", "2023-02-27", dates[4]])
		expect(rangeView(source, { from, to: dates[2] })).toBeNull();
	expect(rangeView(source, { from: dates[0], to: null })).toBeNull();
});
