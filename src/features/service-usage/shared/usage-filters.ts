import { z } from "zod";

import { services } from "./constants";

const serviceSchema = z.enum(services).nullable();
const date = z.iso.date();
const rangeSchema = z.union([
	z.object({ from: z.null(), to: z.null() }),
	z.object({ from: date, to: date }).refine(({ from, to }) => from <= to),
]);

export type UsageFilters = {
	service: z.infer<typeof serviceSchema>;
} & z.infer<typeof rangeSchema>;

export type UsageBounds = { from: string; to: string };
export type InvalidFilters = {
	error: "Invalid filters";
	fields: ("service" | "range")[];
};

type FilterResult = { filters: UsageFilters } | InvalidFilters;
export type PageQuery = Record<string, string | string[] | undefined>;
export type RangeFilter = Pick<UsageFilters, "from" | "to">;
type Query = URLSearchParams | PageQuery;

// Page params and HTTP params both preserve duplicates. Leave repeated
// values as arrays so neither schema can silently choose a winner.
export const resolveUsageFilters = (
	query: Query,
	bounds?: UsageBounds,
	denied: InvalidFilters["fields"] = [],
): {
	filters: UsageFilters;
	rejected: InvalidFilters["fields"];
} => {
	const read = (name: string): string | string[] | null => {
		const value =
			query instanceof URLSearchParams ? query.getAll(name) : query[name];
		if (!Array.isArray(value)) return value ?? null;
		return value.length > 1 ? value : (value[0] ?? null);
	};

	const service = serviceSchema.safeParse(read("service"));
	const range = rangeSchema.safeParse({ from: read("from"), to: read("to") });
	const rejected: InvalidFilters["fields"] = [];
	const validService = service.success && !denied.includes("service");
	if (!validService) rejected.push("service");
	const validRange =
		range.success &&
		!denied.includes("range") &&
		(!bounds || withinBounds(range.data, bounds));
	if (!validRange) rejected.push("range");

	return {
		filters: {
			service: validService ? service.data : null,
			...(validRange ? range.data : { from: null, to: null }),
		},
		rejected,
	};
};

// The browser can display the valid groups, but HTTP must reject malformed input.
export const parseUsageFilters = (query: Query): FilterResult => {
	const { filters, rejected } = resolveUsageFilters(query);
	return rejected.length
		? { error: "Invalid filters", fields: rejected }
		: { filters };
};

const withinBounds = (
	range: z.infer<typeof rangeSchema>,
	bounds: UsageBounds,
): boolean =>
	range.from === null || (range.from >= bounds.from && range.to <= bounds.to);

export const usageKey = ({ service, from, to }: UsageFilters) =>
	["service-usage", service, from, to] as const;

// The first page request must retain duplicate fields for HTTP validation.
// Applied filters have at most one value for each supported field.
export const serializeUsageFilters = (
	params: PageQuery | UsageFilters,
): string => {
	const query = new URLSearchParams();
	for (const name of ["service", "from", "to"] as const) {
		const value = params[name];
		if (value == null) continue;
		for (const item of Array.isArray(value) ? value : [value])
			query.append(name, item);
	}
	return query.toString();
};
