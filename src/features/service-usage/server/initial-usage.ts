import {
	resolveUsageFilters,
	serializeUsageFilters,
	type InvalidFilters,
	type PageQuery,
} from "../shared/usage-filters";
import type { InitialUsage } from "../shared/usage-response";

import { readReport } from "./read-report";

export const initialUsage = async (
	params: PageQuery,
): Promise<InitialUsage> => {
	let search = serializeUsageFilters(params);
	let rejected: InvalidFilters["fields"] = [];

	try {
		while (true) {
			const view = await readReport(new URLSearchParams(search));

			if (!("error" in view)) {
				return { data: view, rejected };
			}

			const corrected = resolveUsageFilters(params, undefined, [
				...rejected,
				...view.fields,
			]);

			// Each correction must remove a new filter group.
			if (corrected.rejected.length <= rejected.length) {
				return { data: null, rejected };
			}

			rejected = corrected.rejected;
			search = serializeUsageFilters(corrected.filters);
		}
	} catch {
		// Let the browser retry through the API without exposing server errors.
		return { data: null, rejected };
	}
};
