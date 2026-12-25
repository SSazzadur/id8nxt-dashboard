import { Fragment, type ReactElement } from "react";
import { LuArrowLeft, LuArrowRight, LuCrosshair } from "react-icons/lu";

import { Button } from "@/components/ui/button";

import type { UsageResponse } from "../shared/usage-response";
import {
	dateLabel,
	changeLabel,
	count,
	rate,
	comparisonPeriod,
} from "./presentation";

type Props = {
	data: UsageResponse;
	choose: (service: string | null) => void;
};

const RateFinding = ({ data, choose }: Props): ReactElement | null => {
	const { largestRateIncrease: increase, leader } = data.fleet;
	if (!increase) return null;

	const { services, errorRatePoints } = increase;
	const single =
		services.length === 1
			? data.rows.find(row => row.service === services[0])
			: undefined;
	const sameLeader =
		single &&
		leader?.services.length === 1 &&
		single.service === leader.services[0];
	const previous = single?.comparison?.baseline.errorRatePercent;
	const latest = single?.current?.errorRatePercent;
	const delta =
		errorRatePoints < 0.01
			? "less than 0.01 pp"
			: changeLabel(errorRatePoints, true);

	return (
		<p className="text-muted-foreground">
			{sameLeader ? (
				"Its error rate rose the most"
			) : (
				<>
					{services.map((service, index) => (
						<Fragment key={service}>
							{index > 0 && ", "}
							{leader?.services[0] === service ? (
								<strong className="font-medium text-foreground">
									{service}
								</strong>
							) : (
								<button
									className="rounded-sm font-medium text-primary underline underline-offset-2 hover:no-underline"
									aria-label={`Inspect ${service}`}
									onClick={() => {
										choose(service);
										document
											.getElementById("overview")
											?.focus({ preventScroll: true });
									}}
								>
									{service}
								</button>
							)}
						</Fragment>
					))}
					{services.length > 1
						? " tied for the largest error rate increase"
						: " had the largest error rate increase"}
				</>
			)}
			{previous != null &&
				latest != null &&
				rate(previous) !== rate(latest) && (
					<>
						, from {rate(previous)} to {rate(latest)}
					</>
				)}{" "}
			({delta} vs the {comparisonPeriod(data)}).
		</p>
	);
};

const ReviewInsight = ({ data, choose }: Props): ReactElement => {
	const { fleet } = data;
	const { leader } = fleet;
	const { selected } = data.summary;
	const latency = selected?.p95Ms;
	const partial = fleet.reportingServices !== fleet.expectedServices;
	const finding = (): ReactElement => {
		if (selected)
			return (
				<p>
					<strong>{selected.service}</strong> in {selected.region}{" "}
					<span className="block sm:inline sm:border-l sm:pl-2 sm:ml-1 whitespace-nowrap">
						{data.period.mode === "range"
							? dateLabel(data.period.headline.to) +
								" p95 latency "
							: "p95 latency "}
						{latency == null
							? "unavailable"
							: count(latency) + " ms"}
					</span>
				</p>
			);
		if (partial && data.period.mode === "range")
			return (
				<p>
					Coverage is incomplete. Service rankings are unavailable for
					this range.
				</p>
			);
		if (partial)
			return (
				<p>
					Partial totals from {fleet.reportingServices} of{" "}
					{fleet.expectedServices} services. Rankings are unavailable.
				</p>
			);
		if (!leader) return <p>No errors reported across all services.</p>;
		const tied = leader.services.length > 1;
		return (
			<p>
				<strong>{leader.services.join(", ")}</strong>{" "}
				{tied ? "each accounted" : "accounted"} for{" "}
				<strong>{leader.fleetErrorSharePercentEach.toFixed(1)}%</strong>{" "}
				of all errors ({count(leader.errors)}
				{tied ? " each" : ""}).
			</p>
		);
	};

	return (
		<section
			aria-label="Service insight"
			className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/25 bg-primary/8 px-5 py-5 sm:px-7"
		>
			<div className="flex basis-full items-center gap-3 sm:gap-5 md:flex-1">
				<LuCrosshair
					aria-hidden
					className="hidden size-7 shrink-0 text-primary sm:block"
				/>
				<div className="flex flex-col gap-1">
					<div className="text-base font-medium">{finding()}</div>
					{!selected && <RateFinding data={data} choose={choose} />}
				</div>
			</div>
			{(selected || leader) && (
				<Button
					size="lg"
					onClick={() =>
						choose(selected ? null : (leader?.services[0] ?? null))
					}
				>
					{selected ? (
						<>
							<LuArrowLeft data-icon="inline-start" />
							All services
						</>
					) : (
						<>
							Inspect {leader?.services[0]}
							<LuArrowRight data-icon="inline-end" />
						</>
					)}
				</Button>
			)}
		</section>
	);
};
export default ReviewInsight;
