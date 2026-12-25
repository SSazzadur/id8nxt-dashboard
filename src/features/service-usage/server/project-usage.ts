import { baselineDays, type Service } from "../shared/constants";
import type { InvalidFilters, UsageFilters } from "../shared/usage-filters";
import type { UsageResponse, HistoryDay } from "../shared/usage-response";
import type { UsageSnapshot } from "./calculate-metrics";
import { rangeView, type DashboardView } from "./date-range";

export const historyDays = (
	fleet: UsageSnapshot["fleet"],
	selected?: UsageSnapshot["services"][number],
): HistoryDay[] => {
	const daily = selected?.daily ?? fleet.daily;
	return daily.map(day => {
		const { date, metrics } = day;
		let reason: string | null = null;
		if (!metrics) {
			reason =
				"reportingServices" in day
					? `${day.reportingServices} of ${fleet.expectedServices} services reported. Fleet totals omitted.`
					: "No service observation.";
		} else if (metrics.requests === 0) {
			reason = "No requests. Error rate unavailable.";
		}
		return {
			date,
			requests: metrics?.requests ?? null,
			errors: metrics?.errors ?? null,
			errorRate: metrics?.errorRatePercent ?? null,
			reason,
		};
	});
};

type Period = UsageResponse["period"];

const daysBefore = (date: string, days: number): string => {
	const cursor = new Date(date);
	cursor.setUTCDate(cursor.getUTCDate() - days);
	return cursor.toISOString().slice(0, 10);
};

const comparisonIssue = (
	snapshot: UsageSnapshot,
	period: Omit<Period, "comparisonIssue">,
	service: Service | null,
): Period["comparisonIssue"] => {
	const { headline, expectedBaseline } = period;
	const gaps = snapshot.quality.missing.filter(
		day => !service || day.service === service,
	);
	const current = gaps.find(
		day => day.date >= headline.from && day.date <= headline.to,
	);
	if (current)
		return {
			...current,
			reason: "Incomplete coverage in the reporting period.",
		};
	if (expectedBaseline.from < snapshot.startDate) {
		return {
			date: expectedBaseline.from,
			service: null,
			reason: "No full preceding period available.",
		};
	}
	const previous = gaps.find(
		day =>
			day.date >= expectedBaseline.from &&
			day.date <= expectedBaseline.to,
	);
	return previous
		? {
				...previous,
				reason: "Missing observation in the preceding period.",
			}
		: null;
};

const reportingPeriod = (
	snapshot: UsageSnapshot,
	view: DashboardView,
	service: Service | null,
): Period => {
	const from = view.rangeDays ? view.startDate : view.reportingDate;
	const period: Omit<Period, "comparisonIssue"> = {
		mode: view.rangeDays ? "range" : "latest",
		headline: { from, to: view.reportingDate },
		expectedBaseline: {
			from: daysBefore(from, view.rangeDays ?? baselineDays),
			to: daysBefore(from, 1),
		},
		baselineDates: view.baselineDates,
	};
	return {
		...period,
		comparisonIssue: comparisonIssue(snapshot, period, service),
	};
};

// Accept syntactically valid filters. Bounds depend on the retained calendar.
export const projectUsage = (
	snapshot: UsageSnapshot,
	filters: UsageFilters,
): UsageResponse | InvalidFilters => {
	const bounds = { from: snapshot.startDate, to: snapshot.reportingDate };

	const view = rangeView(snapshot, filters);
	if (!view) return { error: "Invalid filters", fields: ["range"] };

	const { fleet, services, quality } = view;
	const selected = services.find(row => row.service === filters.service);
	const period = reportingPeriod(snapshot, view, filters.service);
	// In latest mode history spans the calendar, but coverage describes one day.
	const days = view.rangeDays ?? 1;
	const rows = services.map(
		({ service, region, current, comparison, daily }) => ({
			service,
			region,
			current,
			comparison,
			coverage: {
				expectedServiceDays: days,
				observedServiceDays: daily
					.slice(-days)
					.filter(day => day.metrics !== null).length,
			},
			trend: daily.map(day => day.metrics?.errorRatePercent ?? null),
		}),
	);
	const fleetCoverage = {
		expectedServiceDays: days * fleet.expectedServices,
		observedServiceDays: rows.reduce(
			(sum, row) => sum + row.coverage.observedServiceDays,
			0,
		),
	};
	const byService = new Map(rows.map(row => [row.service, row]));
	const active = selected ?? fleet;
	const activeCoverage = selected
		? byService.get(selected.service)!.coverage
		: fleetCoverage;
	// A complete ranking is a permutation of the same catalog.
	const { ranking } = fleet;

	return {
		filters,
		bounds,
		period,
		summary: {
			current: activeCoverage.observedServiceDays ? active.current : null,
			comparison: active.comparison,
			coverage: activeCoverage,
			selected: selected
				? {
						service: selected.service,
						region: selected.region,
						p95Ms: selected.daily.at(-1)?.p95Ms ?? null,
					}
				: null,
		},
		history: historyDays(fleet, selected),
		fleet: {
			coverage: fleetCoverage,
			expectedServices: fleet.expectedServices,
			reportingServices: fleet.reportingServices,
			rankingAvailable: ranking !== null,
			leader: fleet.leader,
			largestRateIncrease: fleet.largestRateIncrease,
		},
		rows: ranking ? ranking.map(service => byService.get(service)!) : rows,
		quality: {
			expectedServiceDays: quality.expectedServiceDays,
			missing: quality.missing,
			dropped: quality.dropped,
			warnings: quality.warnings,
		},
	};
};
