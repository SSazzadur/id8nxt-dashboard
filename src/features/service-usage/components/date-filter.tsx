import { useState, type ReactElement } from "react";
import type { DateRange } from "react-day-picker";
import { LuCalendarDays, LuChevronDown } from "react-icons/lu";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "@/components/ui/popover";

import type { RangeFilter } from "../shared/usage-filters";
import { calendarDraft, dateLabel } from "./presentation";

type Props = {
	first: string;
	last: string;
	range: RangeFilter;
	apply: (selection: RangeFilter | null) => void;
};

const iso = (day: Date): string => day.toISOString().slice(0, 10);
const label = (from: string, to: string): string =>
	from === to
		? dateLabel(from, true)
		: dateLabel(from) + " – " + dateLabel(to, true);

const DateFilter = ({ first, last, range, apply }: Props): ReactElement => {
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState<DateRange>();
	const start = new Date(first);
	const end = new Date(last);
	const [from, to] = [range.from ?? last, range.to ?? last];
	const commit = (value: RangeFilter | null): void => {
		apply(value);
		setOpen(false);
	};
	const preset = (length: number): void => {
		const date = new Date(last);
		date.setUTCDate(date.getUTCDate() - length + 1);
		commit({ from: iso(date), to: last });
	};
	const days = (end.getTime() - start.getTime()) / 86400000 + 1;

	return (
		<Popover
			open={open}
			onOpenChange={value => {
				if (value) setDraft(calendarDraft(range));
				setOpen(value);
			}}
		>
			<PopoverTrigger
				render={
					<Button
						size="lg"
						variant="outline"
						className="max-sm:w-full"
						aria-label={"Date range, " + label(from, to)}
					/>
				}
			>
				<LuCalendarDays data-icon="inline-start" /> {label(from, to)}{" "}
				<LuChevronDown data-icon="inline-end" />
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="w-74 max-h-(--available-height) overflow-y-auto p-3"
			>
				<PopoverTitle>Date range</PopoverTitle>
				<div className="flex justify-between gap-1">
					{[7, 14]
						.filter(length => length < days)
						.map(length => (
							<Button
								key={length}
								variant="outline"
								size="sm"
								onClick={() => preset(length)}
							>
								Last {length} days
							</Button>
						))}
					<Button
						variant="outline"
						size="sm"
						onClick={() => commit({ from: first, to: last })}
					>
						All days
					</Button>
				</div>
				<Calendar
					mode="range"
					timeZone="UTC"
					resetOnSelect
					defaultMonth={new Date(to)}
					startMonth={start}
					endMonth={end}
					disabled={[{ before: start }, { after: end }]}
					showOutsideDays={false}
					selected={draft}
					onSelect={setDraft}
					className="self-center"
				/>
				<p aria-live="polite" className="text-xs text-muted-foreground">
					{draft?.from
						? label(iso(draft.from), iso(draft.to ?? draft.from))
						: "Choose a start date"}
				</p>
				<div className="flex justify-between gap-2">
					<Button variant="ghost" onClick={() => commit(null)}>
						Latest day
					</Button>
					<Button
						disabled={!draft?.from}
						onClick={() => {
							if (draft?.from)
								commit({
									from: iso(draft.from),
									to: iso(draft.to ?? draft.from),
								});
						}}
					>
						Apply range
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
};
export default DateFilter;
