import { expect, test } from "bun:test";

import {
	reconcileRows,
	reconcileServiceUsage,
} from "@/features/service-usage/server/reconcile-service-usage";

const sample = {
	date: "2024-02-28",
	service: "payments-api" as const,
	region: "ap-south-1",
	requests: 10,
	errors: 1,
	p95_ms: 12,
	cost_usd: 2,
};

test("counts exact repeats once regardless of key order and leaves input untouched", () => {
	const rows = [sample, Object.fromEntries(Object.entries(sample).reverse())];
	const original = structuredClone(rows);
	const { records, quality } = reconcileRows(rows);

	expect(rows).toEqual(original);
	expect(records).toHaveLength(1);
	expect(quality.inputRows).toBe(2);
	expect(quality.dropped).toEqual([
		{ date: sample.date, service: sample.service, reason: "Exact repeat." },
	]);
});

test("keeps only the recognized label without attributing ambiguous traffic", () => {
	const ambiguous = { ...sample, service: "Payments-API", requests: 99 };
	const result = reconcileRows([sample, ambiguous]);
	expect(reconcileRows([ambiguous, sample])).toEqual(result);
	expect(result.records.map(row => row.requests)).toEqual([10]);
	expect(result.quality.dropped).toMatchObject([
		{
			date: sample.date,
			service: null,
			reason: expect.stringContaining("Ownership"),
		},
	]);
});

test("sets conflicting rows aside before normalizing optional measurements", () => {
	const rows = [
		sample,
		{ ...sample, service: "ledger", cost_usd: -1 },
		{ ...sample, service: "ledger", cost_usd: -2 },
	];
	const result = reconcileRows(rows);
	expect(reconcileRows([...rows].reverse())).toEqual(result);
	expect(result.records.map(row => row.service)).toEqual(["payments-api"]);
	expect(result.quality.dropped).toHaveLength(2);
	expect(result.quality.missing).toContainEqual({
		date: sample.date,
		service: "ledger",
	});
	expect(result.quality.warnings).toHaveLength(0);
});

test("retains valid counts and groups missing measurements by observation", () => {
	const { records, quality } = reconcileRows([
		{ ...sample, p95_ms: null, cost_usd: -3 },
	]);
	expect(records[0]).toMatchObject({
		requests: 10,
		errors: 1,
		p95Ms: null,
		costUsd: null,
	});
	expect(quality.warnings).toHaveLength(1);
	expect(quality.warnings[0].reasons).toHaveLength(2);
	expect(quality.dropped).toHaveLength(0);
});

test("includes a completely missing leap day and preserves reported zeros", () => {
	const { dates, records, quality } = reconcileRows([
		{
			...sample,
			date: "2024-03-01",
			requests: 0,
			errors: 0,
			p95_ms: 0,
			cost_usd: 0,
		},
		sample,
	]);
	expect(dates).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"]);
	expect(quality.expectedServiceDays).toBe(24);
	expect(quality.missing).toHaveLength(22);
	expect(
		quality.missing.filter(day => day.date === "2024-02-29"),
	).toHaveLength(8);
	expect(records[1]).toMatchObject({
		requests: 0,
		errors: 0,
		p95Ms: 0,
		costUsd: 0,
	});
	expect(quality.warnings).toHaveLength(0);
});

test("rejects bad core fields without leaking source values or displacing valid rows", () => {
	const invalid = [
		{ date: "2023-02-29" },
		{ requests: -1 },
		{ errors: 0.5 },
		{ errors: 11 },
		{ requests: "10" },
		{ region: "private-value" },
		{ service: "private-value" },
	];
	const { records, quality } = reconcileRows([
		sample,
		...invalid.map(fields => ({ ...sample, ...fields })),
		null,
	]);
	expect(records).toHaveLength(1);
	expect(quality.dropped).toHaveLength(invalid.length + 1);
	expect(JSON.stringify(quality)).not.toContain("private-value");
});

test("fails clearly for malformed, non-array and unusable input", () => {
	expect(() => reconcileServiceUsage("{")).toThrow("invalid JSON");
	expect(() => reconcileServiceUsage("{}")).toThrow("must be an array");
	for (const input of ["[]", "[null]", '[{"service":"unknown"}]']) {
		expect(() => reconcileServiceUsage(input)).toThrow("no usable records");
	}
});
