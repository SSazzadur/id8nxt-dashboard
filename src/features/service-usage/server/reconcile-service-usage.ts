import { isDeepStrictEqual } from "node:util";
import { z } from "zod";

import { serviceRegions, services, type Service } from "../shared/constants";

// Only fixed, public recovery messages may cross the API boundary.
export class UsageDataError extends Error {}

const dateSchema = z.iso.date({ error: "Invalid calendar date." });
const serviceSchema = z.enum(services, {
	error: "Unrecognized service label. Ownership is unconfirmed.",
});

const diagnosticIdentity = z
	.object({
		date: dateSchema.nullable().catch(null),
		service: serviceSchema.nullable().catch(null),
	})
	.catch({ date: null, service: null });

const count = z.int().nonnegative();

// Keep every source field until exact repeats have been identified.
const usageSchema = z
	.looseObject({
		date: dateSchema,
		service: serviceSchema,
		region: z.string({ error: "Missing or invalid region." }),
		requests: count,
		errors: count,
	})
	.refine(row => row.errors <= row.requests, {
		error: "Errors exceed requests.",
	})
	.refine(row => row.region === serviceRegions[row.service], {
		error: "Unexpected region for this service.",
	});

type UsageRow = z.infer<typeof usageSchema>;

const measurementSchema = z.number().nonnegative().nullable().catch(null);

type ServiceDay = {
	date: string;
	service: Service;
};

type Observation = ServiceDay & {
	region: string;
	requests: number;
	errors: number;
	p95Ms: number | null;
	costUsd: number | null;
};

type DroppedRow = {
	date: string | null;
	service: Service | null;
	reason: string;
};

type Warning = ServiceDay & { reasons: string[] };

export type ServiceUsage = {
	dates: string[];
	records: Observation[];
	quality: {
		inputRows: number;
		expectedServiceDays: number;
		dropped: DroppedRow[];
		warnings: Warning[];
		missing: ServiceDay[];
	};
};

const parseRows = (input: string): unknown[] => {
	let rows: unknown;
	try {
		rows = JSON.parse(input);
	} catch {
		throw new UsageDataError("Usage data contains invalid JSON.");
	}

	if (!Array.isArray(rows)) {
		throw new UsageDataError("Usage data must be an array.");
	}
	return rows;
};

const groupRows = (
	rows: readonly unknown[],
	dropped: DroppedRow[],
): Map<string, UsageRow[]> => {
	const groups = new Map<string, UsageRow[]>();

	for (const row of rows) {
		const result = usageSchema.safeParse(row);
		if (!result.success) {
			const issue = result.error.issues[0];
			const field = issue.path[0];
			const reason =
				field === "requests" || field === "errors"
					? `Invalid ${field} count. Expected a nonnegative integer.`
					: issue.message;

			dropped.push({
				...diagnosticIdentity.parse(row),
				reason,
			});
			continue;
		}

		const candidate = result.data;
		const key = `${candidate.date}/${candidate.service}`;
		const group = groups.get(key) ?? [];
		if (group.some(existing => isDeepStrictEqual(existing, candidate))) {
			dropped.push({
				date: candidate.date,
				service: candidate.service,
				reason: "Exact repeat.",
			});
			continue;
		}
		group.push(candidate);
		groups.set(key, group);
	}
	return groups;
};

const toObservation = (row: UsageRow, warnings: Warning[]): Observation => {
	const { date, service, region, requests, errors } = row;
	const p95Ms = measurementSchema.parse(row.p95_ms);
	const costUsd = measurementSchema.parse(row.cost_usd);
	const reasons: string[] = [];

	if (p95Ms === null) reasons.push("Missing or invalid p95 latency.");
	if (costUsd === null) {
		reasons.push(
			typeof row.cost_usd === "number" && row.cost_usd < 0
				? "Unexplained negative cost excluded."
				: "Missing or invalid cost.",
		);
	}
	if (reasons.length) warnings.push({ date, service, reasons });

	return { date, service, region, requests, errors, p95Ms, costUsd };
};

export const reconcileServiceUsage = (input: string): ServiceUsage => {
	return reconcileRows(parseRows(input));
};

export const reconcileRows = (rows: readonly unknown[]): ServiceUsage => {
	const dropped: DroppedRow[] = [];
	const warnings: Warning[] = [];
	const records: Observation[] = [];
	const groups = groupRows(rows, dropped);

	for (const group of groups.values()) {
		if (group.length > 1) {
			for (const { date, service } of group) {
				dropped.push({
					date,
					service,
					reason: "Conflicting records for the same service and date.",
				});
			}
			continue;
		}
		records.push(toObservation(group[0], warnings));
	}

	if (!records.length)
		throw new UsageDataError("Usage data contains no usable records.");

	const byServiceDay = (a: ServiceDay, b: ServiceDay): number =>
		a.date.localeCompare(b.date) || a.service.localeCompare(b.service);
	records.sort(byServiceDay);
	warnings.sort(byServiceDay);
	dropped.sort(
		(a, b) =>
			(a.date ?? "").localeCompare(b.date ?? "") ||
			(a.service ?? "").localeCompare(b.service ?? "") ||
			a.reason.localeCompare(b.reason),
	);

	const dates: string[] = [];
	const missing: ServiceDay[] = [];
	const cursor = new Date(records[0].date);
	const end = new Date(records[records.length - 1].date);

	while (cursor <= end) {
		const date = cursor.toISOString().slice(0, 10);
		dates.push(date);
		for (const service of services) {
			if (groups.get(`${date}/${service}`)?.length !== 1) {
				missing.push({ date, service });
			}
		}
		cursor.setUTCDate(cursor.getUTCDate() + 1);
	}

	return {
		dates,
		records,
		quality: {
			inputRows: rows.length,
			expectedServiceDays: dates.length * services.length,
			dropped,
			warnings,
			missing,
		},
	};
};
