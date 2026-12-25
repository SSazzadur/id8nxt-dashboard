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
	const requests = rows.reduce((sum, r) => sum + r.requests, 0);
	const errors = rows.reduce((sum, r) => sum + r.errors, 0);
	return {
		requests,
		errors,
		rate: requests ? (100 * errors) / requests : null,
	};
};

export const calculate = (usage: RecordSet, filters: Selection) => {
	const { dates, records, issues } = usage;
	const first = dates[0],
		last = dates[dates.length - 1];
	const { service, from, to } = filters;
	const start = dates.indexOf(from ?? last),
		end = dates.indexOf(to ?? last);
	if (start < 0 || end < start) throw new RangeError("Invalid dates");
	const currentDates = dates.slice(start, end + 1);
	const span = from ? currentDates.length : baselineDays;
	const previousDates = dates.slice(Math.max(0, start - span), start);
	const visible = from ? currentDates : dates;
	const summarize = (name: Service | null) => {
		const items = records.filter(r => !name || r.service === name);
		const size = name ? 1 : services.length;
		const rows = items.filter(r => currentDates.includes(r.date));
		const expected = currentDates.length * size;
		const current = totals(rows);
		const before = items.filter(r => previousDates.includes(r.date));
		const prior =
			before.length === span * size && rows.length === expected
				? totals(before)
				: null;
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
			const group = items.filter(r => r.date === date);
			return {
				date,
				metrics: group.length === size ? totals(group) : null,
			};
		});
		return {
			current,
			baseline,
			points,
			expected,
			observed: rows.length,
			history,
			latency: name
				? (rows.find(r => r.date === currentDates.at(-1))?.latency ??
					null)
				: null,
		};
	};
	const fleet = summarize(null);
	const rows = services.map(name => {
		const { history, current, points, observed, expected } =
			summarize(name);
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
		summary: service ? summarize(service) : fleet,
		rows,
		complete,
		fleetErrors: fleet.current?.errors ?? null,
		quality: {
			expected: visible.length * services.length,
			observed: records.filter(r => visible.includes(r.date)).length,
			issues: issues.filter(
				i => !from || (i.date && visible.includes(i.date)),
			),
		},
	};
};
export type View = ReturnType<typeof calculate> & { demo: boolean };
