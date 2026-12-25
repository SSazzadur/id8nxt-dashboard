import { test, expect } from "bun:test";
import { resolveInput } from "@/features/service-usage/server/input";
import { reconcile } from "@/features/service-usage/server/records";

const row = {
	service: "ledger",
	region: "ap-south-1",
	date: "2024-03-01",
	requests: 90,
	errors: 3,
	cost_usd: -1,
	p95_ms: null,
};

const config = { hosted: true, review: true, local: async () => undefined };

test("duplicates collapse, measurements do not discard valid counts", () => {
	const data = reconcile([
		row,
		{ ...row },
		{ ...row, service: "Ledger" },
		{ ...row, errors: 91 },
	]);
	expect(data.records).toHaveLength(1);
	expect(data.records[0].latency).toBeNull();
	expect(data.issues.filter(i => i.reason.includes("retained"))).toHaveLength(
		2,
	);
});

test("conflicting versions are excluded regardless of order", () => {
	const items = [
		row,
		{ ...row, requests: 94 },
		{ ...row, date: "2024-03-03" },
	];
	expect(reconcile(items).records).toEqual(
		reconcile(items.reverse()).records,
	);
	expect(reconcile(items).records).toHaveLength(1);
});

test("review input fails closed", async () => {
	for (const value of [undefined, "", "invalid", "[]"])
		await expect(resolveInput({ ...config, value })).rejects.toThrow();
	expect(
		(await resolveInput({ ...config, value: JSON.stringify([row]) })).demo,
	).toBeFalse();
});

test("public demo ignores private values and local files", async () => {
	const result = await resolveInput({
		...config,
		review: false,
		value: "invalid",
		local: async () => {
			throw Error();
		},
	});
	expect(result.demo).toBeTrue();
	expect(result.usage.dates).toHaveLength(30);
});

test("only missing local files permit fallback", async () => {
	const options = { ...config, hosted: false, review: false };
	expect((await resolveInput(options)).demo).toBeTrue();
	expect(
		(
			await resolveInput({
				...options,
				local: async () => JSON.stringify([row]),
			})
		).demo,
	).toBeFalse();
	await expect(
		resolveInput({ ...options, local: async () => "bad" }),
	).rejects.toThrow();
});

test("quality notes explain each exclusion without echoing untrusted fields", () => {
	const rows = [
		row,
		{ ...row, date: "2024-02-30" },
		{ ...row, region: "invalid-region" },
		{ ...row, service: "unverified-name" },
		{ ...row, errors: 91 },
		{ ...row, requests: -1 },
		null,
	];
	const { issues } = reconcile(rows);
	expect(issues).toEqual(reconcile(rows.reverse()).issues);
	const reasons = issues.map(issue => issue.reason).join(" ");

	for (const reason of [
		"reporting date",
		"region",
		"Ownership",
		"exceeds",
		"nonnegative",
		"negative cost",
	])
		expect(reasons).toContain(reason);
	expect(JSON.stringify(issues)).not.toContain("unverified-name");
});

test("gaps across leap day preserve the missing calendar date", () => {
	const usage = reconcile([row, { ...row, date: "2024-02-28" }]);
	expect(usage.dates).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"]);
	expect(
		usage.issues.filter(issue => issue.date === "2024-02-29"),
	).toHaveLength(8);
});
