import type { UsageSnapshot } from "../server/calculate-metrics";
import type { ServiceUsage } from "../server/reconcile-service-usage";
import type { Service } from "./constants";
import type {
	InvalidFilters,
	UsageBounds,
	UsageFilters,
} from "./usage-filters";

type Coverage = { observedServiceDays: number; expectedServiceDays: number };
type Summary = Pick<
	UsageSnapshot["services"][number],
	"current" | "comparison"
> & {
	coverage: Coverage;
};
type ServiceDetail = { service: Service; region: string; p95Ms: number | null };

export type UsageResponse = {
	filters: UsageFilters;
	bounds: UsageBounds;
	period: {
		mode: "latest" | "range";
		headline: UsageBounds;
		expectedBaseline: UsageBounds;
		baselineDates: string[];
		comparisonIssue: {
			reason: string;
			date: string | null;
			service: Service | null;
		} | null;
	};
	summary: Summary & { selected: ServiceDetail | null };
	history: HistoryDay[];
	fleet: Pick<
		UsageSnapshot["fleet"],
		| "reportingServices"
		| "expectedServices"
		| "leader"
		| "largestRateIncrease"
	> & { rankingAvailable: boolean; coverage: Coverage };
	rows: (Summary & {
		service: Service;
		region: string;
		// One rate per visible history date, in server display order.
		trend: (number | null)[];
	})[];
	quality: Pick<
		ServiceUsage["quality"],
		"expectedServiceDays" | "missing" | "dropped" | "warnings"
	>;
};

export type HistoryDay = {
	date: string;
	requests: number | null;
	errors: number | null;
	errorRate: number | null;
	reason: string | null;
};

export type InitialUsage = {
	data: UsageResponse | null;
	rejected: InvalidFilters["fields"];
};
