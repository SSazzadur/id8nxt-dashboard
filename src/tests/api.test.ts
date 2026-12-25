import { mock, test, expect } from "bun:test";
import { resolveInput } from "@/features/service-usage/server/input";

const loader = mock(async () =>
	resolveInput({ review: false, hosted: true, local: async () => undefined }),
);
mock.module("@/features/service-usage/server/load", () => ({
	loadUsage: loader,
}));

const { GET } = await import("@/app/api/service-usage/route");

const request = (params: string) =>
	GET(new Request("http://localhost/?" + params));

test("reject invalid filters and repeated parameters", async () => {
	for (const query of [
		"service=x",
		"from=2026-06-01",
		"service=search&service=ledger",
		"from=2026-05-01&to=2026-06-01",
	])
		expect((await request(query)).status).toBe(400);
});

test("filtered totals match the overview row", async () => {
	const overview = await (await request("")).json();
	const result = await request("service=ledger");
	expect(result.headers.get("Cache-Control")).toContain("no-store");
	const data = await result.json();
	expect(data.summary.current).toEqual(
		overview.rows.find((row: { name: string }) => row.name === "ledger")
			.current,
	);
	expect(data.demo).toBeTrue();
});

test("failure does not reveal internal details", async () => {
	loader.mockRejectedValueOnce(new Error("private detail"));
	const response = await request("");
	expect(response.status).toBe(500);
	expect(await response.text()).not.toContain("private detail");
});
