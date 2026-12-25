import {
	baselineDays,
	serviceRegions,
	services,
	type Service,
} from "../shared/constants";
import type { ServiceUsage } from "./reconcile-service-usage";

type Counts = { requests: number; errors: number };
type Metrics = Counts & { errorRatePercent: number | null };
type DailyPoint = { date: string; metrics: Metrics | null };
type ServicePoint = DailyPoint & { p95Ms: number | null };
type FleetPoint = DailyPoint & { reportingServices: number };

type Comparison = {
	baseline: Metrics;
	change: Counts & { errorRatePoints: number | null };
};

type ServiceSummary = {
	service: Service;
	region: string;
	current: Metrics | null;
	comparison: Comparison | null;
	daily: ServicePoint[];
};

type Leader = {
	services: Service[];
	errors: number;
	fleetErrorSharePercentEach: number;
};

type RateIncrease = {
	services: Service[];
	errorRatePoints: number;
};

export type UsageSnapshot = {
	startDate: string;
	quality: Omit<ServiceUsage["quality"], "inputRows">;
	reportingDate: string;
	baselineDates: string[];
	fleet: {
		current: Metrics;
		comparison: Comparison | null;
		daily: FleetPoint[];
		expectedServices: number;
		reportingServices: number;
		ranking: Service[] | null;
		leader: Leader | null;
		largestRateIncrease: RateIncrease | null;
	};
	services: ServiceSummary[];
};

const metrics = ({ requests, errors }: Counts): Metrics => ({
	requests,
	errors,
	errorRatePercent: requests === 0 ? null : (100 * errors) / requests,
});

export const total = (rows: Counts[]): Metrics => {
	let requests = 0;
	let errors = 0;
	for (const row of rows) {
		requests += row.requests;
		errors += row.errors;
	}
	return metrics({ requests, errors });
};

const compare = (daily: DailyPoint[]): Comparison | null => {
	const current = daily.at(-1)?.metrics;
	if (!current || daily.length <= baselineDays) return null;

	// Slice the calendar before checking coverage so a gap never shifts the window.
	const prior: Metrics[] = [];
	for (const day of daily.slice(-baselineDays - 1, -1)) {
		if (!day.metrics) return null;
		prior.push(day.metrics);
	}

	const pooled = total(prior);
	const baseline = {
		requests: pooled.requests / baselineDays,
		errors: pooled.errors / baselineDays,
		errorRatePercent: pooled.errorRatePercent,
	};

	return compareTotals(current, baseline);
};

export const compareTotals = (
	current: Metrics,
	baseline: Metrics,
): Comparison => {
	return {
		baseline,
		change: {
			requests: current.requests - baseline.requests,
			errors: current.errors - baseline.errors,
			errorRatePoints:
				current.errorRatePercent === null ||
				baseline.errorRatePercent === null
					? null
					: current.errorRatePercent - baseline.errorRatePercent,
		},
	};
};

type Observation = ServiceUsage["records"][number];

export const rankServices = (
	latest: Pick<Observation, "service" | "errors">[],
	fleetErrors: number,
): Pick<UsageSnapshot["fleet"], "ranking" | "leader"> => {
	if (latest.length !== services.length)
		return { ranking: null, leader: null };

	const ranked = [...latest].sort(
		(a, b) => b.errors - a.errors || a.service.localeCompare(b.service),
	);
	const ranking = ranked.map(row => row.service);
	if (!fleetErrors) return { ranking, leader: null };

	const errors = ranked[0].errors;
	return {
		ranking,
		leader: {
			services: ranked
				.filter(row => row.errors === errors)
				.map(row => row.service),
			errors,
			fleetErrorSharePercentEach: (100 * errors) / fleetErrors,
		},
	};
};

export const largestRateIncrease = (
	summaries: ServiceSummary[],
): RateIncrease | null => {
	const changes: { service: Service; points: number }[] = [];
	for (const { service, comparison } of summaries) {
		const points = comparison?.change.errorRatePoints;
		// A fleet-wide superlative requires a valid comparison for every service.
		if (points == null) return null;
		if (points > 0) changes.push({ service, points });
	}
	if (!changes.length) return null;

	const highest = Math.max(...changes.map(row => row.points));
	// Subtracting percentages can introduce tiny differences between equal rises.
	const tied = changes.filter(row => highest - row.points < 1e-12);
	return { services: tied.map(row => row.service), errorRatePoints: highest };
};

export const calculateMetrics = ({
	dates,
	records,
	quality,
}: ServiceUsage): UsageSnapshot => {
	// Reconciliation guarantees a nonempty, continuous calendar and unique service-days.
	const reportingDate = dates[dates.length - 1];
	const byDate = new Map<string, Observation[]>();
	for (const row of records) {
		const rows = byDate.get(row.date) ?? [];
		rows.push(row);
		byDate.set(row.date, rows);
	}

	const daily = dates.map((date): FleetPoint => {
		const rows = byDate.get(date) ?? [];
		return {
			date,
			reportingServices: rows.length,
			metrics: rows.length === services.length ? total(rows) : null,
		};
	});

	const summaries = services.map((service): ServiceSummary => {
		const history = dates.map((date): ServicePoint => {
			const row = byDate
				.get(date)
				?.find(item => item.service === service);
			return {
				date,
				metrics: row ? metrics(row) : null,
				p95Ms: row?.p95Ms ?? null,
			};
		});

		return {
			service,
			region: serviceRegions[service],
			current: history[history.length - 1].metrics,
			comparison: compare(history),
			daily: history,
		};
	});

	// Partial totals are useful for the current summary only, never the trend.
	const latest = byDate.get(reportingDate) ?? [];
	const current = total(latest);
	return {
		startDate: dates[0],
		quality,
		reportingDate,
		baselineDates: dates.slice(-baselineDays - 1, -1),
		fleet: {
			current,
			comparison: compare(daily),
			daily,
			expectedServices: services.length,
			reportingServices: latest.length,
			...rankServices(latest, current.errors),
			largestRateIncrease: largestRateIncrease(summaries),
		},
		services: summaries,
	};
};
