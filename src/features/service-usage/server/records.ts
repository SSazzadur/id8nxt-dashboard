import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import { services, regions, dayMs } from "../shared/constants";

const count = z.int().nonnegative();
const reading = z.number().nonnegative().nullable().catch(null);
const schema = z
	.looseObject({
		date: z.iso.date(),
		service: z.enum(services),
		region: z.string(),
		requests: count,
		errors: count,
	})
	.refine(
		row =>
			row.errors <= row.requests && row.region === regions[row.service],
	);

type Raw = z.infer<typeof schema>;
type Issue = { date: string | null; service: string | null; reason: string };
export type RecordSet = ReturnType<typeof reconcile>;

export const reconcile = (input: unknown) => {
	const rows = z.array(z.unknown()).parse(input);
	const issues: Issue[] = [];
	const groups = new Map<string, Raw[]>();
	for (const row of rows) {
		const result = schema.safeParse(row);
		if (!result.success) {
			const identity = z
				.object({
					date: z.iso.date().catch(""),
					service: z.enum(services).nullable().catch(null),
				})
				.safeParse(row);
			issues.push({
				date: identity.data?.date || null,
				service: identity.data?.service ?? null,
				reason: "Invalid or unrecognized record excluded.",
			});
			continue;
		}
		const record = result.data;
		const key = record.date + "/" + record.service;
		const group = groups.get(key) ?? [];
		if (group.some(other => isDeepStrictEqual(other, record))) {
			issues.push({
				date: record.date,
				service: record.service,
				reason: "Duplicate excluded.",
			});
			continue;
		}
		group.push(record);
		groups.set(key, group);
	}
	const records = Array.from(groups.values())
		.flatMap(group => {
			const row = group[0];
			const { date, service, requests, errors } = row;
			if (group.length > 1) {
				issues.push({
					date,
					service,
					reason: "Conflicting records excluded.",
				});
				return [];
			}
			const latency = reading.parse(row.p95_ms);
			if (latency === null)
				issues.push({
					date,
					service,
					reason: "Latency unavailable. Counts retained.",
				});
			if (reading.parse(row.cost_usd) === null)
				issues.push({
					date,
					service,
					reason: "Invalid or missing cost excluded. Counts retained.",
				});
			return [{ date, service, requests, errors, latency }];
		})
		.sort(
			(a, b) =>
				a.date.localeCompare(b.date) ||
				a.service.localeCompare(b.service),
		);
	if (!records.length) throw new Error("No usable observations");
	const first = Date.parse(records[0].date);
	const last = Date.parse(records[records.length - 1].date);
	const length = 1 + (last - first) / dayMs;
	if (length > 366) throw new Error("Unsupported reporting span");
	const dates = Array.from({ length }, (_, i) =>
		new Date(first + i * dayMs).toISOString().slice(0, 10),
	);
	for (const date of dates)
		for (const service of services) {
			if (groups.get(date + "/" + service)?.length !== 1)
				issues.push({ date, service, reason: "Missing observation." });
		}
	return { dates, records, issues };
};
