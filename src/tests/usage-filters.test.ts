import { expect, test } from "bun:test";

import { services } from "@/features/service-usage/shared/constants";
import {
	parseUsageFilters,
	resolveUsageFilters,
	serializeUsageFilters,
	usageKey,
	type InvalidFilters,
	type UsageFilters,
} from "@/features/service-usage/shared/usage-filters";

const defaults = { service: null, from: null, to: null };
const range = { from: "2024-02-28", to: "2024-02-29" };
const invalidRange: InvalidFilters = {
	error: "Invalid filters",
	fields: ["range"],
};

test("default, service, range and combined filters round trip with distinct keys", () => {
	const cases: [UsageFilters, string][] = [
		[defaults, ""],
		[{ ...defaults, service: "ledger" }, "service=ledger"],
		[{ service: null, ...range }, "from=2024-02-28&to=2024-02-29"],
		[
			{ service: "ledger", ...range },
			"service=ledger&from=2024-02-28&to=2024-02-29",
		],
	];
	for (const [filters, query] of cases) {
		expect(serializeUsageFilters(filters)).toBe(query);
		expect(parseUsageFilters(new URLSearchParams(query))).toEqual({
			filters,
		});
		expect(usageKey(filters)).toEqual([
			"service-usage",
			filters.service,
			filters.from,
			filters.to,
		]);
	}
});

test("unrelated parameters and ordering do not affect the canonical query", () => {
	const query = new URLSearchParams(
		"extra=a&to=2024-02-29&extra=b&service=ledger&from=2024-02-28",
	);
	expect(parseUsageFilters(query)).toEqual({
		filters: { service: "ledger", ...range },
	});
	expect(parseUsageFilters({ extra: ["a", "b"] })).toEqual({
		filters: defaults,
	});
});

test("accepts only exact catalog IDs", () => {
	for (const service of services) {
		expect(parseUsageFilters({ service })).toEqual({
			filters: { ...defaults, service },
		});
	}
	for (const service of ["", "Ledger", "ledger ", "unknown", "constructor"]) {
		expect(parseUsageFilters({ service })).toEqual({
			error: "Invalid filters",
			fields: ["service"],
		});
	}
});

test("rejects unpaired, impossible, noncanonical and reversed dates", () => {
	for (const query of [
		"from=2024-02-28",
		"to=2024-02-29",
		"from=&to=",
		"from=2023-02-29&to=2023-03-01",
		"from=2024-2-28&to=2024-02-29",
		"from=2024-02-29&to=2024-02-28",
		"from=2024-02-28&to=2024-02-29T00:00:00Z",
	]) {
		expect(parseUsageFilters(new URLSearchParams(query))).toEqual(
			invalidRange,
		);
	}
});

test("rejects repeated fields even for identical values and collects both groups safely", () => {
	for (const name of ["from", "to"] as const) {
		const query = new URLSearchParams(range);
		query.append(name, range[name]);
		expect(parseUsageFilters(query)).toEqual(invalidRange);
	}
	expect(
		parseUsageFilters(new URLSearchParams("service=ledger&service=ledger")),
	).toEqual({ error: "Invalid filters", fields: ["service"] });
	expect(
		parseUsageFilters({ service: ["ledger", "search"], from: "bad" }),
	).toEqual({ error: "Invalid filters", fields: ["service", "range"] });
});

test("bounds are inclusive and an explicit last day keeps its own key", () => {
	const latest = { service: null, from: range.to, to: range.to };
	expect(parseUsageFilters({ from: range.to, to: range.to })).toEqual({
		filters: latest,
	});
	expect(usageKey(latest)).not.toEqual(usageKey(defaults));
	for (const dates of [range, { from: range.to, to: range.to }]) {
		expect(resolveUsageFilters(dates, range)).toEqual({
			filters: { service: null, ...dates },
			rejected: [],
		});
	}
	for (const dates of [
		{ ...range, from: "2024-02-27" },
		{ ...range, to: "2024-03-01" },
	]) {
		expect(
			resolveUsageFilters({ service: "ledger", ...dates }, range),
		).toEqual({
			filters: { ...defaults, service: "ledger" },
			rejected: ["range"],
		});
	}
});

test("shallow URL navigation keeps valid groups and keys only the applied filters", () => {
	const raw = {
		service: ["ledger", "ledger"],
		from: [range.from],
		to: [range.to],
	};
	const duplicate = resolveUsageFilters(raw);
	expect(duplicate.rejected).toEqual(["service"]);
	expect(usageKey(duplicate.filters)).toEqual(
		usageKey({ service: null, ...range }),
	);
	expect(raw.service).toEqual(["ledger", "ledger"]);
	const invalidDates = resolveUsageFilters({
		service: ["ledger"],
		from: [range.from],
		to: [],
	});
	expect(invalidDates.rejected).toEqual(["range"]);
	expect(serializeUsageFilters(invalidDates.filters)).toBe("service=ledger");
	expect(resolveUsageFilters({ service: [], from: [], to: [] })).toEqual({
		filters: defaults,
		rejected: [],
	});
	expect(
		resolveUsageFilters({ service: [""], from: [], to: [""] }).rejected,
	).toEqual(["service", "range"]);
});
