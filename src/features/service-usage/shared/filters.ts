import { z } from "zod";
import { services } from "./constants";
import type { Selection } from "../server/metrics";

export const parseFilters = (query: URLSearchParams): Selection | null => {
	const fields = ["service", "from", "to"];

	if (fields.some(name => query.getAll(name).length > 1)) return null;
	const result = z
		.object({
			service: z.enum(services).nullable(),
			from: z.iso.date().nullable(),
			to: z.iso.date().nullable(),
		})
		.safeParse({
			service: query.get("service"),
			from: query.get("from"),
			to: query.get("to"),
		});

	if (!result.success) return null;
	const { from, to } = result.data;

	if (Boolean(from) !== Boolean(to) || (from && to && from > to)) return null;

	return result.data;
};
