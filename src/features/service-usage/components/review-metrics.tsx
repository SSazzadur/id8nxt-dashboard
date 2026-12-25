import type { ReactElement } from "react";

import { cn } from "@/lib/utils";

import { baselineDays } from "../shared/constants";
import type { UsageResponse } from "../shared/usage-response";
import {
	changeLabel,
	count,
	dateLabel,
	rate,
	comparisonPeriod,
} from "./presentation";
import Sparkline from "./sparkline";

type Props = { data: UsageResponse };

const ReviewMetrics = ({ data }: Props): ReactElement => {
	const { current, comparison, coverage, selected } = data.summary;
	const { baseline, change } = comparison ?? {};
	const missing = coverage.expectedServiceDays - coverage.observedServiceDays;
	const unavailable = !current;
	const period = data.period.baselineDates.map(date => dateLabel(date));
	const latest = data.period.mode === "latest";
	const countsBaseline = latest
		? `${baselineDays}-day daily average`
		: comparisonPeriod(data);
	const rateBaseline = latest
		? `${baselineDays}-day pooled rate`
		: comparisonPeriod(data);

	const metrics = [
		{
			label: "Requests",
			basis: countsBaseline,
			value: current && count(current.requests),
			previous: baseline && count(baseline.requests),
			delta: change?.requests,
			values: data.history.map(day => day.requests),
		},
		{
			label: "Errors",
			basis: countsBaseline,
			value: current && count(current.errors),
			previous: baseline && count(baseline.errors),
			delta: change?.errors,
			values: data.history.map(day => day.errors),
		},
		{
			label: "Error rate",
			basis: rateBaseline,
			value: current && rate(current.errorRatePercent),
			previous: baseline && rate(baseline.errorRatePercent),
			delta: change?.errorRatePoints,
			values: data.history.map(day => day.errorRate),
		},
	];
	return (
		<section
			id="daily-summary"
			aria-live="polite"
			aria-label="Daily summary"
			className="rounded-lg border bg-card"
		>
			{!unavailable ? (
				<dl className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-6">
					{metrics.map(
						({ label, basis, value, previous, delta, values }) => (
							<div
								key={label}
								className="flex min-w-0 flex-col gap-2 px-5 py-4 sm:px-4 sm:py-0 xl:px-5 2xl:px-7"
							>
								<dt className="font-medium">{label}</dt>
								<dd className="flex items-center justify-between gap-3">
									<span className="text-2xl font-semibold tracking-tight md:text-3xl xl:text-4xl">
										{value}
									</span>
									<span
										className={cn(
											"h-11 w-2/5 min-w-0 text-primary sm:hidden md:block xl:h-14",
											label === "Errors" &&
												"text-destructive",
										)}
									>
										{values.length > 1 && (
											<Sparkline values={values} filled />
										)}
									</span>
								</dd>
								<dd className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
									{delta != null ? (
										<>
											<span
												className={cn(
													"font-semibold text-sm text-primary",
													label !== "Requests" &&
														delta > 0 &&
														"text-destructive",
													label !== "Requests" &&
														delta < 0 &&
														"text-success",
												)}
											>
												{changeLabel(
													delta,
													label === "Error rate",
												)}
											</span>
											<span
												title={
													period[0] +
													" – " +
													period.at(-1) +
													" · " +
													previous
												}
											>
												vs{" "}
												<span className="sm:max-xl:sr-only">
													{previous} ·{" "}
												</span>
												{basis}
											</span>
										</>
									) : (
										"Comparison unavailable"
									)}
								</dd>
							</div>
						),
					)}
				</dl>
			) : (
				<p className="p-6">
					No observations for {selected?.service ?? "any service"} in
					this period.
				</p>
			)}
			{!unavailable && data.period.mode === "range" && missing > 0 && (
				<p className="px-5 pb-4 text-warning">
					Partial totals · {missing} missing{" "}
					{missing === 1 ? "service-day" : "service-days"}
				</p>
			)}
			{data.period.mode === "latest" &&
				!selected &&
				data.fleet.reportingServices !==
					data.fleet.expectedServices && (
					<p className="px-5 pb-4 text-warning">
						Partial totals · {data.fleet.reportingServices} of{" "}
						{data.fleet.expectedServices} services reported
					</p>
				)}
		</section>
	);
};
export default ReviewMetrics;
