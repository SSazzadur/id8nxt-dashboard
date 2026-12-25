import { fetchUsage, UsageRequestError } from "../shared/fetch-usage";
import {
	resolveUsageFilters,
	serializeUsageFilters,
	type InvalidFilters,
	type PageQuery,
} from "../shared/usage-filters";
import type { InitialUsage } from "../shared/usage-response";

export const initialUsage = async (
	params: PageQuery,
): Promise<InitialUsage> => {
	let search = serializeUsageFilters(params);
	let rejected: InvalidFilters["fields"] = [];
	while (true) {
		try {
			const data = await fetchUsage(search, {
				origin: "http://127.0.0.1:3000",
			});
			return { data, rejected };
		} catch (error) {
			if (!(error instanceof UsageRequestError) || error.status !== 400)
				return { data: null, rejected };
			const corrected = resolveUsageFilters(params, undefined, [
				...rejected,
				...error.fields,
			]);
			// Each retry must remove a new group. There are only two.
			if (corrected.rejected.length <= rejected.length)
				return { data: null, rejected };
			rejected = corrected.rejected;
			search = serializeUsageFilters(corrected.filters);
		}
	}
};
