import type { ReactElement } from "react";
import { LuChevronDown, LuDatabase } from "react-icons/lu";

import type { UsageResponse } from "../shared/usage-response";
import { dateLabel } from "./presentation";

type Props = { data: UsageResponse };

const QualityNotes = ({ data }: Props): ReactElement => {
	const {
		quality,
		filters: { service },
	} = data;
	const startDate = data.history[0].date;
	const reportingDate = data.period.headline.to;
	const { missing, warnings, dropped } = quality;
	const gaps = missing.filter(day => day.service === service);
	const notes = [
		...missing.map(day => ({
			...day,
			reason: "No observation. Excluded from complete daily totals.",
		})),
		...warnings.map(row => ({
			...row,
			reason: row.reasons.join(" ") + " Counts retained.",
		})),
		...dropped.map(row => ({
			...row,
			reason: row.reason + " Row excluded.",
		})),
	];
	return (
		<details
			id="quality"
			className="group scroll-mt-6 rounded-lg border bg-card"
		>
			<summary className="flex min-h-12 items-center gap-2 rounded-lg px-4 py-3 font-medium hover:bg-muted sm:px-6">
				<LuDatabase
					aria-hidden
					className="size-4 text-muted-foreground"
				/>
				<span className="flex flex-wrap items-center gap-x-2">
					Data quality
					<span className="text-xs font-normal text-muted-foreground">
						{quality.expectedServiceDays - missing.length} of{" "}
						{quality.expectedServiceDays} service-days
					</span>
				</span>
				<LuChevronDown
					aria-hidden
					className="ml-auto size-4 transition-transform group-open:rotate-180"
				/>
			</summary>
			<div className="flex flex-col gap-3 px-4 pb-5 sm:px-6">
				{service && (
					<p>
						{service} ·{" "}
						{gaps.length
							? "Missing on " +
								gaps.map(day => dateLabel(day.date)).join(", ")
							: "No missing days"}
					</p>
				)}
				<p>
					All services · {dateLabel(startDate, true)} –{" "}
					{dateLabel(reportingDate, true)} · {dropped.length} excluded
					rows · {warnings.length} records with warnings
				</p>
				<ul className="flex flex-col gap-2 text-muted-foreground">
					{notes.map((note, index) => (
						<li key={index}>
							{note.date ? dateLabel(note.date) : "Unknown date"}{" "}
							· {note.service ?? "Unassigned"} · {note.reason}
						</li>
					))}
				</ul>
			</div>
		</details>
	);
};
export default QualityNotes;
