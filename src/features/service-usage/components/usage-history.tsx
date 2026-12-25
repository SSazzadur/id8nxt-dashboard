"use client";

import type { ReactElement } from "react";
import { LuChevronDown, LuTable2 } from "react-icons/lu";
import {
	CartesianGrid,
	Area,
	AreaChart,
	ReferenceLine,
	ReferenceDot,
	XAxis,
	YAxis,
} from "recharts";

import {
	ChartContainer,
	ChartTooltip,
	type ChartConfig,
} from "@/components/ui/chart";

import type { HistoryDay, UsageResponse } from "../shared/usage-response";
import { count, dateLabel, rate } from "./presentation";

const config = {
	errorRate: { label: "Error rate", color: "var(--color-chart-1)" },
} satisfies ChartConfig;

const DailyDetails = ({ day }: { day: HistoryDay }): ReactElement => (
	<div className="flex max-w-44 flex-col gap-1 rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-md">
		<strong>{dateLabel(day.date, true)}</strong>
		{day.requests !== null && day.errors !== null && (
			<>
				<span>{count(day.requests)} requests</span>
				<span>{count(day.errors)} errors</span>
				<span className="font-medium">
					{rate(day.errorRate)} error rate
				</span>
			</>
		)}
		{day.reason && <span>{day.reason}</span>}
	</div>
);

const DailyTable = ({
	days,
	scope,
}: {
	days: HistoryDay[];
	scope: string;
}): ReactElement => (
	<details className="group mt-auto border-t">
		<summary className="flex min-h-11 items-center gap-2 rounded-b-lg px-4 font-medium hover:bg-muted sm:px-6">
			<LuTable2 aria-hidden className="size-4 text-muted-foreground" />
			Daily figures
			<LuChevronDown
				aria-hidden
				className="ml-auto size-4 transition-transform group-open:rotate-180"
			/>
		</summary>
		<div
			className="max-h-80 overflow-auto px-2 sm:px-5"
			tabIndex={0}
			role="region"
			aria-label={scope + " daily figures"}
		>
			<table className="w-full text-right max-sm:text-xs">
				<caption className="sr-only">
					{scope} daily requests, errors and error rate
				</caption>
				<thead className="sticky top-0 bg-card text-muted-foreground">
					<tr className="*:px-1 *:py-2 *:font-medium">
						<th className="text-left">Date</th>
						<th>Requests</th>
						<th>Errors</th>
						<th>Error rate</th>
					</tr>
				</thead>
				<tbody>
					{days.map(day => (
						<tr
							key={day.date}
							className="border-t hover:bg-muted/60 *:px-1 *:py-2"
						>
							<th scope="row" className="text-left font-medium">
								<time dateTime={day.date}>
									{dateLabel(day.date)}
								</time>
							</th>
							{day.requests === null || day.errors === null ? (
								<td
									colSpan={3}
									className="text-muted-foreground"
								>
									{day.reason}
								</td>
							) : (
								<>
									<td>{count(day.requests)}</td>
									<td>{count(day.errors)}</td>
									<td>{rate(day.errorRate)}</td>
								</>
							)}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	</details>
);

type Props = { data: UsageResponse };

const UsageHistory = ({ data }: Props): ReactElement => {
	const selected = data.filters.service;
	const scope = selected ?? "All services";
	const days = data.history;
	const startDate = days[0].date;
	const latest = days.at(-1);
	const gaps = days.filter(day => day.reason);
	return (
		<section
			aria-labelledby="history-title"
			className="flex min-w-0 flex-col rounded-lg border bg-card md:col-span-3"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-1 px-5 pt-5 sm:px-6 sm:pt-6">
				<h2 id="history-title" className="panel-title">
					{selected ? "Error rate" : "Fleet error rate"}{" "}
					<span className="font-normal text-muted-foreground">
						{selected && "· " + scope}
					</span>
				</h2>
				<p className="text-xs text-muted-foreground">
					{startDate !== data.period.headline.to &&
						dateLabel(startDate) + " – "}
					{dateLabel(data.period.headline.to, true)}
				</p>
			</div>
			{days.every(day => day.errorRate === null) ? (
				<p className="flex min-h-44 items-center justify-center p-6 text-center text-muted-foreground">
					No daily error rates available for this period.
				</p>
			) : (
				<ChartContainer
					config={config}
					className="my-4 h-52 w-full aspect-auto sm:h-60"
				>
					<AreaChart
						key={scope + startDate + data.period.headline.to}
						data={days}
						accessibilityLayer
						aria-label={scope + " daily error rate"}
						margin={{ top: 24, right: 30, bottom: 2, left: 4 }}
					>
						<defs>
							<linearGradient
								id="rate-fill"
								x1="0"
								y1="0"
								x2="0"
								y2="1"
							>
								<stop
									stopColor="var(--primary)"
									stopOpacity={0.32}
								/>
								<stop
									offset="1"
									stopColor="var(--primary)"
									stopOpacity={0.02}
								/>
							</linearGradient>
						</defs>
						<CartesianGrid
							vertical={false}
							stroke="var(--border)"
							strokeOpacity={0.85}
						/>
						<XAxis
							tick={{ fill: "var(--muted-foreground)" }}
							dataKey="date"
							tickFormatter={date => dateLabel(date)}
							axisLine={false}
							tickLine={false}
							tickMargin={10}
							interval="preserveStartEnd"
							minTickGap={28}
						/>
						<YAxis
							tick={{ fill: "var(--muted-foreground)" }}
							tickFormatter={value => value + "%"}
							axisLine={false}
							tickLine={false}
							width={56}
							tickMargin={8}
							tickCount={5}
						/>
						<ChartTooltip
							isAnimationActive={false}
							filterNull={false}
							cursor={{
								stroke: "var(--muted-foreground)",
								strokeDasharray: "3 3",
							}}
							content={({ active, label }) => {
								const day = days.find(
									item => item.date === label,
								);
								return active && day ? (
									<DailyDetails day={day} />
								) : null;
							}}
						/>
						{gaps.map(day => (
							<ReferenceLine
								key={day.date}
								x={day.date}
								stroke="var(--warning)"
								strokeDasharray="3 4"
							/>
						))}
						<Area
							dataKey="errorRate"
							name="Error rate"
							type="linear"
							stroke="var(--color-errorRate)"
							strokeWidth={2.5}
							fill="url(#rate-fill)"
							fillOpacity={1}
							dot={{
								r: 1.5,
								fill: "var(--primary)",
								strokeWidth: 0,
							}}
							activeDot={{ r: 4 }}
							connectNulls={false}
							isAnimationActive={false}
						/>
						{latest?.errorRate != null && (
							<ReferenceDot
								x={latest.date}
								y={latest.errorRate}
								r={4}
								fill="var(--primary)"
								stroke="var(--card)"
								strokeWidth={1.5}
								label={{
									value: rate(latest.errorRate),
									position: "top",
									fill: "var(--foreground)",
									fontWeight: 600,
									offset: 5,
								}}
							/>
						)}
					</AreaChart>
				</ChartContainer>
			)}
			{gaps.length > 0 && (
				<ul className="mb-3 px-4 text-xs text-warning sm:px-6">
					{gaps.map(day => (
						<li key={day.date}>
							{dateLabel(day.date)} · {day.reason}
						</li>
					))}
				</ul>
			)}
			<DailyTable days={days} scope={scope} />
		</section>
	);
};
export default UsageHistory;
