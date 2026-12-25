import "server-only";

import {
	parseUsageFilters,
	type InvalidFilters,
} from "../shared/usage-filters";
import type { UsageResponse } from "../shared/usage-response";
import { calculateMetrics } from "./calculate-metrics";
import { loadServiceUsage } from "./load-service-usage";
import { projectUsage } from "./project-usage";

export const readReport = async (
	query: URLSearchParams,
): Promise<UsageResponse | InvalidFilters> => {
	const parsed = parseUsageFilters(query);

	if ("error" in parsed) {
		return parsed;
	}

	const usage = await loadServiceUsage();
	const snapshot = calculateMetrics(usage);

	return projectUsage(snapshot, parsed.filters);
};
