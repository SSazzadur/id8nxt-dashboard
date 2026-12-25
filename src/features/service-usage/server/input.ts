import { services, regions, dayMs } from "../shared/constants";
import { reconcile, type RecordSet } from "./records";

type Source = { demo: boolean; usage: RecordSet };
type Input = {
	hosted: boolean;
	review: boolean;
	value?: string;
	local: () => Promise<string | undefined>;
};

// Deterministic invented observations make the public demo repeatable.
const demoRows = (): unknown[] =>
	Array.from({ length: 30 }, (_, i) =>
		services.map((service, j) => {
			const requests = Math.round(
				(24000 + 13000 * j) * (1 + 0.13 * Math.sin(i + j)),
			);
			const rate =
				0.001 +
				j * 0.0003 +
				0.0006 * Math.cos(i * 2 + j) +
				(service === "notifications" ? Math.max(i - 21, 0) * 0.005 : 0);
			return {
				date: new Date(Date.UTC(2026, 5, 1) + dayMs * i)
					.toISOString()
					.slice(0, 10),
				service,
				region: regions[service],
				requests,
				errors: Math.round(requests * rate),
				p95_ms: 70 + j * 35 + i,
				cost_usd: 24 + j,
			};
		}),
	)
		.flat()
		.filter((_, i) => i !== 81);

export const resolveInput = async ({
	hosted,
	review,
	value,
	local,
}: Input): Promise<Source> => {
	if (hosted && !review) return { demo: true, usage: reconcile(demoRows()) };
	const raw = hosted ? value : await local();
	if (raw !== undefined)
		return { demo: false, usage: reconcile(JSON.parse(raw)) };
	if (review) throw new Error("Required input missing");
	return { demo: true, usage: reconcile(demoRows()) };
};
