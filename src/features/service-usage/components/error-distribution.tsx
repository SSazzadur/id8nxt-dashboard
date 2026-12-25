import type { ReactElement } from "react";

import { cn } from "@/lib/utils";

import type { UsageResponse } from "../shared/usage-response";
import { count } from "./presentation";

type Props = {
	data: UsageResponse;
	choose: (service: string | null) => void;
};

const ErrorDistribution = ({
	data: { rows, fleet, filters },
	choose,
}: Props): ReactElement => (
	<section
		className="flex min-w-0 flex-col md:col-span-2 gap-4 rounded-lg border bg-card p-5 sm:p-6"
		aria-labelledby="distribution-title"
	>
		<h2 id="distribution-title" className="panel-title">
			{fleet.rankingAvailable
				? "Errors by service"
				: "Reporting days by service"}
		</h2>
		<div className="flex flex-1 flex-col justify-between">
			{rows.map(({ service, current, coverage }) => {
				const reported = coverage.observedServiceDays;
				const errorWidth =
					fleet.leader && current
						? current.errors / fleet.leader.errors
						: 0;
				const active = filters.service === service;
				return (
					<button
						key={service}
						aria-pressed={active}
						onClick={() => choose(active ? null : service)}
						className="group flex min-h-9 items-center gap-2 rounded-md text-left text-sm hover:bg-muted focus-visible:bg-muted"
					>
						<span
							className={cn(
								"w-24 shrink-0 group-hover:text-primary",
								active && "font-semibold text-primary",
							)}
						>
							{service}
						</span>
						<span className="flex-1" aria-hidden>
							<span
								className={cn(
									"block h-3 rounded-r-xs bg-primary",
									!fleet.rankingAvailable &&
										reported <
											coverage.expectedServiceDays &&
										"bg-warning",
									fleet.leader?.services.includes(service) &&
										"bg-destructive",
								)}
								style={{
									width:
										(fleet.rankingAvailable
											? errorWidth
											: reported /
												coverage.expectedServiceDays) *
											100 +
										"%",
								}}
							/>
						</span>
						<span className="min-w-11 text-right font-medium">
							{fleet.rankingAvailable
								? count(current?.errors ?? 0)
								: reported +
									" / " +
									coverage.expectedServiceDays}
						</span>
					</button>
				);
			})}
		</div>
	</section>
);
export default ErrorDistribution;
