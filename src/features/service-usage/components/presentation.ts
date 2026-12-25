import type { DateRange } from "react-day-picker";
import type { IconType } from "react-icons";
import {
	LuBell,
	LuChartColumn,
	LuCreditCard,
	LuDatabase,
	LuImage,
	LuLayers,
	LuLockKeyhole,
	LuSearch,
} from "react-icons/lu";

import { baselineDays, type Service } from "../shared/constants";
import type { RangeFilter } from "../shared/usage-filters";
import type { UsageResponse } from "../shared/usage-response";

export const comparisonPeriod = (view: UsageResponse): string => {
	const days =
		view.period.mode === "range" ? view.history.length : baselineDays;
	return days === 1 ? "previous day" : `previous ${days} days`;
};

export const count = (value: number): string =>
	value.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const rate = (value: number | null): string =>
	value === null ? "Unavailable" : `${value.toFixed(2)}%`;

export const dateLabel = (date: string, year = false): string =>
	new Date(date).toLocaleDateString("en-US", {
		timeZone: "UTC",
		month: "short",
		day: "numeric",
		year: year ? "numeric" : undefined,
	});

export const changeLabel = (value: number | null, points = false): string => {
	if (value === null) return "Unavailable";
	const sign = value < 0 ? "−" : "+";
	const magnitude = Math.abs(value);
	const threshold = points ? 0.01 : 1;
	const number = points ? magnitude.toFixed(2) : count(magnitude);
	if (!value) return "No change";
	return (
		sign +
		(magnitude < threshold ? "<" + threshold : number) +
		(points ? " pp" : "")
	);
};

export const serviceIcons: Record<Service, IconType> = {
	search: LuSearch,
	notifications: LuBell,
	"web-gateway": LuLayers,
	"payments-api": LuCreditCard,
	"auth-api": LuLockKeyhole,
	"media-resize": LuImage,
	ledger: LuDatabase,
	reports: LuChartColumn,
};

// Latest mode displays a date, but it has no explicit one-day selection.
export const calendarDraft = (range: RangeFilter): DateRange | undefined => {
	if (!range.from || !range.to) return undefined;

	return { from: new Date(range.from), to: new Date(range.to) };
};
