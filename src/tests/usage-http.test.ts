import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";

import { initialUsage } from "@/features/service-usage/server/initial-usage";
import { reconcileRows } from "@/features/service-usage/server/reconcile-service-usage";
import {
	serviceRegions,
	services,
} from "@/features/service-usage/shared/constants";
import { fetchUsage } from "@/features/service-usage/shared/fetch-usage";

// Bun runs outside Next's server module graph. Exercise the real GET and
// snapshot builder with a fixture in place of the private file.
mock.module("server-only", () => ({}));
const loader =
	await import("@/features/service-usage/server/load-service-usage");
const { GET } = await import("@/app/api/service-usage/route");

const origin = "http://127.0.0.1:3000";
const endpoint = origin + "/api/service-usage";
const dates = ["2024-02-28", "2024-02-29", "2024-03-01"];
const range = { from: dates[1], to: dates[2] };
const fixture = reconcileRows(
	dates.flatMap(date =>
		services.map(service => ({
			date,
			service,
			region: serviceRegions[service],
			requests: 100,
			errors: 1,
			p95_ms: 10,
			cost_usd: 2,
		})),
	),
);
const requests: string[] = [];

beforeEach(() => {
	requests.length = 0;
	spyOn(loader, "loadServiceUsage").mockResolvedValue(fixture);
	const http: {
		fetch(url: string, options?: RequestInit): Promise<Response>;
	} = globalThis;
	spyOn(http, "fetch").mockImplementation(async (url, options) => {
		const request = new Request(url, options);
		requests.push(request.url);
		return GET(request);
	});
});
afterEach(() => mock.restore());

test("direct filtered page loads one projected view from the trusted origin", async () => {
	const result = await initialUsage({
		service: "ledger",
		...range,
		extra: "ignored",
	});
	expect(requests).toEqual([
		endpoint + "?service=ledger&from=2024-02-29&to=2024-03-01",
	]);
	expect(result.rejected).toEqual([]);
	expect(result.data?.summary.selected?.service).toBe("ledger");
	expect(result.data?.summary.current?.requests).toBe(200);
	expect(result.data?.history).toHaveLength(2);
	expect(result.data?.rows).toHaveLength(services.length);
	expect(result.data).not.toHaveProperty("services");
});

test("invalid syntax is rejected before loading and never echoes input", async () => {
	const response = await GET(
		new Request(endpoint + "?service=private&from=bad"),
	);
	expect(response.status).toBe(400);
	expect(response.headers.get("Cache-Control")).toBe("no-store");
	expect(await response.json()).toEqual({
		error: "Invalid filters",
		fields: ["service", "range"],
	});
	expect(loader.loadServiceUsage).not.toHaveBeenCalled();
});

test("duplicate services recover to the requested dates only", async () => {
	const result = await initialUsage({
		service: ["ledger", "ledger"],
		...range,
	});
	expect(requests).toHaveLength(2);
	expect(requests[0]).toContain("service=ledger&service=ledger");
	expect(result.rejected).toEqual(["service"]);
	expect(result.data?.filters).toEqual({ service: null, ...range });
});

test("bounds recovery preserves a valid service and terminates after two corrections", async () => {
	const invalid = { ...range, from: "2020-01-01" };
	const result = await initialUsage({ service: "ledger", ...invalid });
	expect(result.rejected).toEqual(["range"]);
	expect(result.data?.filters).toEqual({
		service: "ledger",
		from: null,
		to: null,
	});
	expect(requests).toHaveLength(2);
	const both = await initialUsage({ service: "bad", ...invalid });
	expect(both.rejected).toEqual(["service", "range"]);
	expect(requests).toHaveLength(5);
	expect(requests.at(-1)).toBe(endpoint);
});

test("success and unexpected loader failures are uncached and failures stay scoped", async () => {
	const response = await GET(new Request(endpoint));
	expect(response.status).toBe(200);
	expect(response.headers.get("Cache-Control")).toBe("no-store");
	spyOn(loader, "loadServiceUsage").mockRejectedValue(
		new Error("private path"),
	);
	const failed = await GET(new Request(endpoint));
	expect(failed.status).toBe(500);
	expect(failed.headers.get("Cache-Control")).toBe("no-store");
	expect(await failed.json()).toEqual({
		error: "Unable to prepare service usage. Try again later.",
	});
	expect(await initialUsage({ service: "ledger" })).toEqual({
		data: null,
		rejected: [],
	});
	expect(requests).toEqual([endpoint + "?service=ledger"]);
	await expect(fetchUsage("", { origin })).rejects.toMatchObject({
		status: 500,
		fields: [],
	});
});

test("retry after an initial failure recovers an out-of-bounds range under the service key", async () => {
	const params = { service: "ledger", from: "2020-01-01", to: dates[2] };
	spyOn(loader, "loadServiceUsage").mockRejectedValueOnce(
		new Error("read failed"),
	);
	expect(await initialUsage(params)).toEqual({ data: null, rejected: [] });
	const retry = await initialUsage(params);
	expect(retry.rejected).toEqual(["range"]);
	expect(retry.data?.filters).toEqual({
		service: "ledger",
		from: null,
		to: null,
	});
	const requested =
		endpoint + "?service=ledger&from=2020-01-01&to=2024-03-01";
	expect(requests).toEqual([
		requested,
		requested,
		endpoint + "?service=ledger",
	]);
});
