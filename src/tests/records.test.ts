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
