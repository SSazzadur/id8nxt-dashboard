"use client";

import type { ReactElement } from "react";

import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import DateFilter from "./components/date-filter";
import ErrorDistribution from "./components/error-distribution";
import { dateLabel } from "./components/presentation";
import QualityNotes from "./components/quality-notes";
import ReviewInsight from "./components/review-insight";
import ReviewMetrics from "./components/review-metrics";
import ServiceFilter from "./components/service-filter";
import ServiceRanking from "./components/service-ranking";
import Sidebar from "./components/sidebar";
import UsageHistory from "./components/usage-history";
import { services } from "./shared/constants";
import type { RangeFilter } from "./shared/usage-filters";
import type { InitialUsage, UsageResponse } from "./shared/usage-response";
import { useUsage } from "./use-usage";

type Props = { children: ReactElement; initial: InitialUsage };

const rangeContext = ({
	baselineDates: dates,
	comparisonIssue: issue,
}: UsageResponse["period"]): string => {
	if (issue) {
		if (issue.date && issue.service)
			return `Comparison unavailable. ${issue.service} has no data for ${dateLabel(issue.date)}.`;
		return issue.reason;
	}
	const first = dateLabel(dates[0]);
	return dates.length === 1
		? "Compared with " + first
		: `Compared with ${first} – ${dateLabel(dates[dates.length - 1])}`;
};

const UsageSummary = ({ initial, children }: Props): ReactElement => {
	const { data, filters, bounds, rejected, pending, retry, setParams } =
		useUsage(initial);
	const applyRange = (range: RangeFilter | null): void => {
		void setParams({
			from: range?.from ? [range.from] : null,
			to: range?.to ? [range.to] : null,
		});
	};
	const choose = (value: string | null): void => {
		void setParams({ service: value ? [value] : null });
	};
	const inspect = (value: string | null): void => {
		choose(value);
		const main = document.getElementById("overview");
		if (!main) return;
		// Result buttons unmount during a cache miss. Keep keyboard focus
		// on the overview instead of letting it fall back to the document.
		const scrolled = main.getBoundingClientRect().top < 0;
		if (scrolled || main.contains(document.activeElement)) {
			main.focus({ preventScroll: true });
		}
		if (scrolled) window.scrollTo({ top: 0, behavior: "instant" });
	};
	return (
		<div className="flex min-h-dvh flex-col lg:flex-row">
			<a
				href="#overview"
				className="sr-only focus:not-sr-only focus:fixed focus:z-10 focus:bg-card focus:p-3"
			>
				Skip to overview
			</a>
			<Sidebar
				hasData={!!data}
				selected={filters.service}
				choose={inspect}
				hasNotes={Boolean(
					data &&
					(data.quality.dropped.length ||
						data.quality.warnings.length ||
						data.quality.missing.length),
				)}
			/>
			<main
				id="overview"
				tabIndex={-1}
				className="mx-auto flex w-full min-w-0 max-w-384 flex-1 flex-col gap-5 px-4 py-6 focus:outline-none sm:gap-6 sm:px-7 sm:py-8 xl:px-10 xl:py-10"
			>
				<header className="flex flex-wrap items-center justify-between gap-4">
					{children}
					<div className="flex items-center gap-3 max-sm:w-full max-sm:flex-col">
						{bounds && (
							<DateFilter
								first={bounds.from}
								last={bounds.to}
								range={filters}
								apply={applyRange}
							/>
						)}
						<ServiceFilter
							services={services}
							selected={filters.service ?? undefined}
							choose={choose}
						/>
					</div>
				</header>
				<div
					aria-busy={pending}
					className="flex flex-col gap-5 sm:gap-6"
				>
					{pending && (
						<div
							role="status"
							className="flex flex-col gap-5 sm:gap-6"
						>
							<span className="sr-only">
								Loading service usage
							</span>
							<Skeleton className="h-96 sm:h-40" />
							<div className="grid gap-5 sm:gap-6 md:grid-cols-5">
								<Skeleton className="h-96 md:col-span-3" />
								<Skeleton className="h-96 md:col-span-2" />
							</div>
						</div>
					)}
					{!data && !pending && (
						<Alert>
							<AlertTitle>
								Service usage is unavailable
							</AlertTitle>
							<AlertDescription>
								Check that the dataset is installed and contains
								valid records, then try again.
							</AlertDescription>
							<Button className="mt-3 w-fit" onClick={retry}>
								Try again
							</Button>
						</Alert>
					)}
					{data && (
						<>
							{rejected.includes("service") && (
								<Alert>
									<AlertTitle>
										Unknown service. Showing all services.
									</AlertTitle>
									<Button
										variant="link"
										className="w-fit"
										onClick={() => choose(null)}
									>
										Reset filter
									</Button>
								</Alert>
							)}
							{rejected.includes("range") && (
								<Alert>
									<AlertTitle>
										Invalid date range. Showing the latest
										day.
									</AlertTitle>
									<Button
										variant="link"
										className="w-fit"
										onClick={() => applyRange(null)}
									>
										Reset dates
									</Button>
								</Alert>
							)}
							{data.period.mode === "range" && (
								<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
									<p>
										{data.history.length}-day totals ·{" "}
										{rangeContext(data.period)}
									</p>
									<Button
										variant="outline"
										size="sm"
										onClick={() => applyRange(null)}
									>
										Reset dates
									</Button>
								</div>
							)}
							<ReviewMetrics data={data} />
							<div className="flex flex-col gap-5 sm:gap-6">
								<ReviewInsight data={data} choose={inspect} />
								<div className="grid gap-5 sm:gap-6 md:grid-cols-5 has-[details[open]]:items-start">
									<UsageHistory data={data} />
									<ErrorDistribution
										data={data}
										choose={inspect}
									/>
								</div>
							</div>
							<ServiceRanking data={data} choose={inspect} />
							<QualityNotes data={data} />
						</>
					)}
				</div>
			</main>
		</div>
	);
};

export default UsageSummary;
