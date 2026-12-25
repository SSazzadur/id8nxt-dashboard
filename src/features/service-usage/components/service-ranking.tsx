import type { ReactElement } from "react";

import { cn } from "@/lib/utils";

import type { UsageResponse } from "../shared/usage-response";
import {
	serviceIcons,
	comparisonPeriod,
	count,
	rate,
	changeLabel,
} from "./presentation";
import Sparkline from "./sparkline";

type Props = {
	data: UsageResponse;
	choose: (service: string | null) => void;
};

type RowProps = {
	row: UsageResponse["rows"][number];
	active: boolean;
	choose: Props["choose"];
	highlight: boolean;
	ceiling: number;
};

const ServiceRow = ({
	row,
	active,
	choose,
	highlight,
	ceiling,
}: RowProps): ReactElement => {
	const { service, current, comparison, trend, coverage } = row;
	const partial =
		current && coverage.observedServiceDays < coverage.expectedServiceDays;
	const delta = comparison?.change.errorRatePoints ?? null;
	const Icon = serviceIcons[service];
	return (
		<tr
			className={cn(
				"bg-card transition-colors hover:bg-muted [&>*]:border-t",
				active && "bg-row-selected",
				highlight && !active && "bg-row-highlight",
			)}
		>
			<th
				scope="row"
				className="sticky left-0 z-10 bg-inherit text-left font-medium max-md:border-r"
			>
				<button
					aria-pressed={active}
					className="flex min-h-13 items-center gap-3 rounded-md hover:text-primary hover:underline aria-pressed:font-semibold aria-pressed:text-primary"
					onClick={() => choose(active ? null : service)}
				>
					<Icon
						className="hidden size-4 text-muted-foreground sm:block"
						aria-hidden
					/>
					{service}
					{partial && <span className="text-xs text-warning">*</span>}
				</button>
			</th>
			<td>{current ? count(current.requests) : "—"}</td>
			<td>{current ? count(current.errors) : "—"}</td>
			<td>
				{current?.errorRatePercent == null
					? "—"
					: rate(current.errorRatePercent)}
			</td>
			<td
				className={cn(
					"font-medium",
					delta !== null && delta > 0 && "text-destructive",
					delta !== null && delta < 0 && "text-success",
				)}
			>
				{delta === null ? "—" : changeLabel(delta, true)}
			</td>
			<td className="w-1/5">
				<div
					className={cn(
						"h-8 text-primary",
						highlight && "text-destructive",
					)}
				>
					<Sparkline values={trend} ceiling={ceiling} />
				</div>
			</td>
		</tr>
	);
};

const ServiceRanking = ({ data, choose }: Props): ReactElement => {
	const { rows } = data;
	const { largestRateIncrease } = data.fleet;
	// All service trends share a scale so their relative magnitudes stay visible.
	const ceiling = Math.max(
		...rows.flatMap(row => row.trend.map(rate => rate ?? 0)),
	);
	return (
		<section className="overflow-hidden rounded-lg border bg-card">
			<div className="flex flex-wrap items-center justify-between gap-2 px-4 py-5 sm:px-6">
				<h2 className="panel-title" id="ranking">
					Service performance
				</h2>
				<p className="text-xs text-muted-foreground">
					Rate change vs {comparisonPeriod(data)} (pp)
				</p>
			</div>
			<div
				role="region"
				aria-labelledby="ranking"
				tabIndex={0}
				className="overflow-x-auto focus-visible:-outline-offset-2"
			>
				<table className="w-full min-w-160 border-separate border-spacing-0 text-right whitespace-nowrap [&_tr>*]:px-3 [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4 sm:[&_tr>*:first-child]:pl-6 sm:[&_tr>*:last-child]:pr-6">
					<thead className="bg-muted text-muted-foreground">
						<tr className="*:py-2.5 *:font-medium">
							<th
								scope="col"
								className="sticky left-0 z-10 bg-muted text-left max-md:border-r"
							>
								Service
							</th>
							<th>Requests</th>
							<th>Errors</th>
							<th>Error rate</th>
							<th className="min-w-32">Change</th>
							<th className="text-left">
								{data.history.length}-day trend
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.map(row => (
							<ServiceRow
								key={row.service}
								row={row}
								active={data.filters.service === row.service}
								choose={choose}
								highlight={
									largestRateIncrease?.services.includes(
										row.service,
									) ?? false
								}
								ceiling={ceiling}
							/>
						))}
					</tbody>
				</table>
			</div>
			{rows.some(
				row =>
					row.current?.errorRatePercent == null ||
					row.comparison?.change.errorRatePoints == null,
			) && (
				<p className="px-4 pb-3 text-xs text-muted-foreground">
					— means unavailable.{" "}
					{data.period.mode === "range" &&
						data.quality.missing.length > 0 &&
						"* indicates partial totals."}
				</p>
			)}
		</section>
	);
};
export default ServiceRanking;
