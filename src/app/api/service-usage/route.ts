import { readReport } from "@/features/service-usage/server/read-report";
import { UsageDataError } from "@/features/service-usage/server/reconcile-service-usage";

const headers = { "Cache-Control": "no-store" };

export const GET = async (request: Request): Promise<Response> => {
	try {
		const view = await readReport(new URL(request.url).searchParams);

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
