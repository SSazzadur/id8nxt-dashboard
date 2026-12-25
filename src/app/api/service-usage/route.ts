import { loadUsage } from "@/features/service-usage/server/load";
import { calculate } from "@/features/service-usage/server/metrics";
import { parseFilters } from "@/features/service-usage/shared/filters";

const respond = (body: unknown, status = 200): Response =>
	Response.json(body, {
		status,
		headers: { "Cache-Control": "private, no-store" },
	});

export const GET = async (request: Request): Promise<Response> => {
	const filters = parseFilters(new URL(request.url).searchParams);

	if (!filters)
		return respond({ error: "Invalid service or date range." }, 400);

	try {
		const { demo, usage } = await loadUsage();

		if (
			filters.from &&
			(!usage.dates.includes(filters.from) ||
				!usage.dates.includes(filters.to ?? ""))
		)
			return respond(
				{ error: "Dates outside the reporting period." },
				400,
			);

		return respond({ ...calculate(usage, filters), demo });
	} catch {
		return respond(
			{ error: "Unable to load usage records. Check the data source." },
			500,
		);
	}
};
