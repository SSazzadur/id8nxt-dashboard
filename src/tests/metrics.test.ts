import { test, expect } from "bun:test";
import { calculate } from "@/features/service-usage/server/metrics";
import { reconcile } from "@/features/service-usage/server/records";

const records = Array.from({ length: 8 }, (_, i) => ({
	date: "2024-03-0" + (i + 1),
	service: "ledger",
	region: "ap-south-1",
	requests: i === 0 ? 400 : 100,
	errors: i === 0 ? 10 : 0,
}));

const latest = { service: "ledger", from: null, to: null } as const;

test("counts use means and rates use summed traffic", () => {
	const { summary, complete } = calculate(reconcile(records), latest);
	expect(summary.baseline).toEqual({
		requests: 1000 / 7,
		errors: 10 / 7,
		rate: 1,
	});
	expect(summary.points).toBe(-1);
	expect(complete).toBeFalse();
});

test("explicit days and ranges use matching prior totals", () => {
	const { summary } = calculate(reconcile(records), {
		...latest,
		from: "2024-03-03",
		to: "2024-03-04",
	});
	expect(summary.baseline?.requests).toBe(500);
	expect(summary.current?.requests).toBe(200);
	expect(summary.points).toBe(-2);
	expect(
		calculate(reconcile(records), {
			...latest,
			from: "2024-03-08",
			to: "2024-03-08",
		}).summary.history,
	).toHaveLength(1);
});

test("missing calendar dates are not zero traffic", () => {
	const { summary } = calculate(
		reconcile(records.filter((_, i) => i !== 3)),
		latest,
	);
	expect(summary.baseline).toBeNull();
	expect(summary.history[3].metrics).toBeNull();
	expect(
		calculate(
			reconcile([{ ...records[0], requests: 0, errors: 0 }]),
			latest,
		).summary.current?.rate,
	).toBeNull();
});

test("explain whether the current or comparison period is incomplete", () => {
	const usage = reconcile(records.filter((_, i) => i !== 3));
	const view = calculate(usage, latest);
	expect(view.summary.unavailable).toContain("2024-03-04");
	const missing = calculate(usage, {
		...latest,
		from: "2024-03-04",
		to: "2024-03-04",
	});
	expect(missing.summary.unavailable).toContain("reporting period");
	expect(missing.summary.current).toBeNull();
	expect(missing.summary.history[0].metrics).toBeNull();

	const first = calculate(usage, {
		...latest,
		from: "2024-03-01",
		to: "2024-03-01",
	});
	expect(first.summary.unavailable).toContain("earlier days");
});

test("a missing fleet member does not suppress a complete service comparison", () => {
	const usage = reconcile(records);

	const fleet = calculate(usage, { ...latest, service: null });
	expect(fleet.summary.unavailable).toContain("reporting period");
	expect(fleet.summary.current?.requests).toBe(100);
	expect(fleet.summary.history.at(-1)?.metrics).toBeNull();
	expect(calculate(usage, latest).summary.unavailable).toBeNull();
});
