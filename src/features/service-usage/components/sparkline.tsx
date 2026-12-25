import { useId, type ReactElement } from "react";

type Props = { values: (number | null)[]; filled?: boolean; ceiling?: number };

// Preserve calendar spacing and restart the stroke after each missing day.
const Sparkline = ({
	values,
	filled = false,
	ceiling,
}: Props): ReactElement | null => {
	const id = useId();
	const available = values.filter(value => value !== null);
	if (!available.length) return null;
	const max = ceiling ?? Math.max(...available);
	const min = ceiling === undefined ? Math.min(...available) : 0;
	const segments: { x: number; y: number }[][] = [];
	values.forEach((value, index) => {
		if (value === null) return;
		if (index === 0 || values[index - 1] === null) segments.push([]);
		const x = (100 * index) / Math.max(values.length - 1, 1);
		const y = max === min ? 20 : 36 - (32 * (value - min)) / (max - min);
		segments[segments.length - 1].push({ x, y });
	});
	return (
		<svg
			aria-hidden
			viewBox="0 0 100 40"
			preserveAspectRatio="none"
			className="size-full overflow-visible"
		>
			{filled && (
				<defs>
					<linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
						<stop stopColor="currentColor" stopOpacity=".28" />
						<stop
							offset="1"
							stopColor="currentColor"
							stopOpacity=".02"
						/>
					</linearGradient>
				</defs>
			)}
			{segments.map(points => {
				const first = points[0].x;
				const last = points[points.length - 1].x;
				if (points.length === 1)
					return (
						<circle
							key={first}
							cx={first}
							cy={points[0].y}
							r={1.5}
							fill="currentColor"
						/>
					);
				const line = points
					.map(({ x, y }) => x.toFixed(2) + "," + y.toFixed(2))
					.join(" ");
				return (
					<g key={first}>
						{filled && (
							<polygon
								fill={`url(#${id})`}
								points={`${first},40 ${line} ${last},40`}
							/>
						)}
						<polyline
							points={line}
							stroke="currentColor"
							strokeWidth={filled ? 2 : 1.6}
							strokeLinejoin="round"
							strokeLinecap="round"
							vectorEffect="non-scaling-stroke"
							fill="none"
						/>
					</g>
				);
			})}
		</svg>
	);
};
export default Sparkline;
