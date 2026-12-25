import { z } from "zod";

import type { InvalidFilters } from "./usage-filters";
import type { UsageResponse } from "./usage-response";

const endpoint = "/api/service-usage";
const errorSchema = z.object({
	error: z.string(),
	fields: z.array(z.enum(["service", "range"])).optional(),
});

export class UsageRequestError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly fields: InvalidFilters["fields"] = [],
	) {
		super(message);
	}
}

export const fetchUsage = async (
	search: string,
	{ origin = "", signal }: { origin?: string; signal?: AbortSignal } = {},
): Promise<UsageResponse> => {
	const timeout = AbortSignal.timeout(15000);
	const url = origin + endpoint + (search ? "?" + search : "");
	const response = await fetch(url, {
		cache: "no-store",
		signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
	});
	if (!response.ok) {
		const body = errorSchema.safeParse(
			await response.json().catch(() => null),
		);
		throw new UsageRequestError(
			response.status,
			body.data?.error ?? "Service usage is unavailable.",
			body.data?.fields,
		);
	}
	return response.json();
};
