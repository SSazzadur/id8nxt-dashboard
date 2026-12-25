import type { RangeFilter } from "../shared/usage-filters";
import {
	compareTotals,
	largestRateIncrease,
	rankServices,
	total,
	type UsageSnapshot,
} from "./calculate-metrics";

export type DashboardView = UsageSnapshot & { rangeDays?: number };

type Day =
	| UsageSnapshot["fleet"]["daily"][number]
	| UsageSnapshot["services"][number]["daily"][number];

const completeTotal = (days: Day[], length: number): Day["metrics"] => {
	const values = days.flatMap(day => day.metrics ?? []);
	return values.length === length ? total(values) : null;
};

// The snapshot already contains every reconciled service-day. Slice the same
// calendar for all services, including gaps, before pooling counts.
export const rangeView = (
	snapshot: UsageSnapshot,
	{ from, to }: RangeFilter,
): DashboardView | null => {
	if (from === null && to === null) return snapshot;
	const calendar = snapshot.fleet.daily;
	const start = calendar.findIndex(day => day.date === from);
	const end = calendar.findIndex(day => day.date === to);
	if (!from || !to || start < 0 || end < start) return null;

	const length = end - start + 1;
	const previousStart = Math.max(0, start - length);
	const daily = calendar.slice(start, end + 1);
	const prior = calendar.slice(previousStart, start);
	const services = snapshot.services.map(row => {
		const series = row.daily.slice(start, end + 1);
		const observed = series.flatMap(day => day.metrics ?? []);
		const current = observed.length ? total(observed) : null;
		const baseline = completeTotal(
			row.daily.slice(previousStart, start),
			length,
		);
		return {
			...row,
			daily: series,
			current,
			comparison:
				current && observed.length === length && baseline
					? compareTotals(current, baseline)
					: null,
		};
	});
	const observedServices = services.flatMap(row => row.current ?? []);
	const current = total(observedServices);
	const baseline = completeTotal(prior, length);
	const complete = services.filter(row =>
		row.daily.every(day => day.metrics),
	);
	const ranking = complete.flatMap(row =>
		row.current
			? [{ service: row.service, errors: row.current.errors }]
			: [],
	);
	const inRange = ({ date }: { date: string | null }) =>
		date !== null && date >= from && date <= to;
	const { quality } = snapshot;
	const dropped = quality.dropped.filter(inRange);
	const missing = quality.missing.filter(inRange);
	const expectedServiceDays = services.length * length;
	return {
		startDate: from,
		reportingDate: to,
		rangeDays: length,
		baselineDates: prior.map(day => day.date),
		services,
		fleet: {
			daily,
			current,
			expectedServices: services.length,
			reportingServices: complete.length,
			comparison:
				baseline && complete.length === services.length
					? compareTotals(current, baseline)
					: null,
			...rankServices(ranking, current.errors),
			largestRateIncrease: largestRateIncrease(services),
		},
		quality: {
			expectedServiceDays,
			dropped,
			missing,
			warnings: quality.warnings.filter(inRange),
		},
	};
};
