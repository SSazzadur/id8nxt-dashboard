import { calculateMetrics } from "@/features/service-usage/server/calculate-metrics";
import { loadServiceUsage } from "@/features/service-usage/server/load-service-usage";
import { projectUsage } from "@/features/service-usage/server/project-usage";
import { UsageDataError } from "@/features/service-usage/server/reconcile-service-usage";
import { parseUsageFilters } from "@/features/service-usage/shared/usage-filters";

const headers = { "Cache-Control": "no-store" };

export const GET = async (request: Request): Promise<Response> => {
	const parsed = parseUsageFilters(new URL(request.url).searchParams);
	if ("error" in parsed)
		return Response.json(parsed, { status: 400, headers });

	try {
		const snapshot = calculateMetrics(await loadServiceUsage());
		const view = projectUsage(snapshot, parsed.filters);
		return Response.json(view, {
			status: "error" in view ? 400 : 200,
			headers,
		});
	} catch (error) {
		const message =
			error instanceof UsageDataError
				? error.message
				: "Unable to prepare service usage. Try again later.";
		return Response.json({ error: message }, { status: 500, headers });
	}
};
