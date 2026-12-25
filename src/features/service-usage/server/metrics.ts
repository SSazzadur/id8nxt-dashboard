import { baselineDays, services, type Service } from "../shared/constants";
import type { RecordSet } from "./records";

type Observation = RecordSet["records"][number];

type Totals = { requests: number; errors: number; rate: number | null };

export type Selection = {
	service: Service | null;
	from: string | null;
	to: string | null;
};

const totals = (rows: Observation[]): Totals | null => {
	if (!rows.length) return null;
	const requests = rows.reduce((sum, row) => sum + row.requests, 0);
	const errors = rows.reduce((sum, row) => sum + row.errors, 0);

	return {
		requests,
		errors,
		rate: requests ? (100 * errors) / requests : null,
	};
};

export const calculate = (usage: RecordSet, filters: Selection) => {
	const { dates, records, issues } = usage;

	const first = dates[0];
	const last = dates[dates.length - 1];
	const { service, from, to } = filters;
	const start = dates.indexOf(from ?? last);
	const end = dates.indexOf(to ?? last);

	if (start < 0 || end < start) throw new RangeError("Invalid dates");
	const currentDates = dates.slice(start, end + 1);
	const span = from ? currentDates.length : baselineDays;
	const previousDates = dates.slice(Math.max(0, start - span), start);
	const visible = from ? currentDates : dates;

	// Every series shares the same calendar so a missing day never shifts a comparison.
	const calendar = new Map(dates.map(date => [date, [] as Observation[]]));

	for (const row of records) calendar.get(row.date)?.push(row);

	const summarize = (name: Service | null) => {
		const size = name ? 1 : services.length;
		const onDay = (date: string): Observation[] => {
			const daily = calendar.get(date) ?? [];

			return name ? daily.filter(row => row.service === name) : daily;
		};

		const rows = currentDates.flatMap(onDay);
		const expected = currentDates.length * size;
		const current = totals(rows);
		const missingPrevious = previousDates.find(
			date => onDay(date).length !== size,
		);

		let unavailable: string | null = null;

		if (rows.length !== expected)
			unavailable = "Incomplete reporting period.";
		else if (previousDates.length !== span)
			unavailable = "Not enough earlier days to compare.";
		else if (missingPrevious)
			unavailable = "Missing comparison data on " + missingPrevious + ".";

		const prior = unavailable ? null : totals(previousDates.flatMap(onDay));

		// Only counts are averaged. The rate uses pooled requests for both modes.
		const divisor = from ? 1 : span;
		const baseline = prior
			? {
					requests: prior.requests / divisor,
					errors: prior.errors / divisor,
					rate: prior.rate,
				}
			: null;
		const points =
			current?.rate != null && baseline?.rate != null
				? current.rate - baseline.rate
				: null;

		const history = visible.map(date => {
			const group = onDay(date);

			return {
				date,
				metrics: group.length === size ? totals(group) : null,
			};
		});

		return {
			current,
			unavailable,
			baseline,
			points,
			expected,
			observed: rows.length,
			history,
			latency: name
				? (rows.find(row => row.date === currentDates.at(-1))
						?.latency ?? null)
				: null,
		};
	};

	const fleet = summarize(null);
	const summaries = services.map(name => ({
		name,
		summary: summarize(name),
	}));
	const rows = summaries.map(({ name, summary }) => {
		const { history, current, points, observed, expected } = summary;

		return {
			name,
			current,
			points,
			observed,
			expected,
			trend: history.map(day => day.metrics?.rate ?? null),
		};
	});
	const complete = fleet.observed === fleet.expected;

	if (complete)
		rows.sort(
			(a, b) =>
				(b.current?.errors ?? 0) - (a.current?.errors ?? 0) ||
				a.name.localeCompare(b.name),
		);

	return {
		first,
		last,
		filters,
		summary:
			summaries.find(item => item.name === service)?.summary ?? fleet,
		rows,
		complete,
		fleetErrors: fleet.current?.errors ?? null,
		quality: {
			expected: visible.length * services.length,
			observed: records.filter(row => visible.includes(row.date)).length,
			issues: issues.filter(
				i => !from || (i.date && visible.includes(i.date)),
			),
		},
	};
};

export type View = ReturnType<typeof calculate> & { demo: boolean };
