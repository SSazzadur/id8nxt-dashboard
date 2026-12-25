import { useTheme } from "next-themes";
import type { ReactElement } from "react";
import {
	LuLayoutGrid,
	LuChevronRight,
	LuDatabase,
	LuMoon,
	LuSun,
} from "react-icons/lu";

import { services, type Service } from "../shared/constants";
import { serviceIcons } from "./presentation";

type Props = {
	hasData: boolean;
	selected: Service | null;
	choose: (name: string | null) => void;
	hasNotes: boolean;
};

const ThemeSwitch = (): ReactElement => {
	const { setTheme, resolvedTheme } = useTheme();
	return (
		<button
			className="nav-item"
			aria-label="Toggle light and dark mode"
			onClick={() =>
				setTheme(resolvedTheme === "dark" ? "light" : "dark")
			}
		>
			<LuMoon className="hidden dark:block" />
			<LuSun className="dark:hidden" />
			<span className="hidden lg:block">Appearance</span>
			<span className="ml-auto hidden text-xs text-muted-foreground lg:block">
				<span className="dark:hidden">Light</span>
				<span className="hidden dark:inline">Dark</span>
			</span>
		</button>
	);
};
const openQuality = (): void => {
	const details = document.querySelector<HTMLDetailsElement>("#quality");
	if (!details) return;
	details.open = true;
	details.querySelector("summary")?.focus({ preventScroll: true });
	details.scrollIntoView({ block: "start" });
};

const Sidebar = ({
	hasData,
	selected,
	choose,
	hasNotes,
}: Props): ReactElement => (
	<aside className="flex items-center justify-between gap-3 border-b bg-sidebar px-4 py-2 lg:sticky lg:top-0 lg:h-dvh lg:w-56 lg:shrink-0 lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:pt-6 lg:pb-8 xl:w-64 xl:px-5">
		<div className="wordmark" role="img" aria-label="ID8NXT" />
		<nav className="hidden lg:block" aria-label="Service navigation">
			<button
				className="nav-item"
				aria-current={!selected ? "page" : undefined}
				onClick={() => choose(null)}
			>
				<LuLayoutGrid />
				Overview
			</button>
			<h2 className="mb-2 mt-8 px-3 text-xs font-medium text-muted-foreground">
				Services
			</h2>
			<div className="flex flex-col gap-1">
				{services.map(service => {
					const Icon = serviceIcons[service];
					return (
						<button
							key={service}
							className="nav-item"
							aria-current={
								selected === service ? "page" : undefined
							}
							onClick={() => choose(service)}
						>
							<Icon />
							{service}
						</button>
					);
				})}
			</div>
		</nav>
		<div className="flex items-center gap-2 lg:mt-auto lg:flex-col lg:border-t lg:pt-4">
			{hasData && (
				<button
					className="nav-item"
					onClick={openQuality}
					aria-controls="quality"
				>
					{hasNotes ? (
						<span className="size-2 rounded-full bg-warning lg:mx-1" />
					) : (
						<LuDatabase />
					)}
					Data quality
					<LuChevronRight className="ml-auto hidden lg:block" />
				</button>
			)}
			<ThemeSwitch />
		</div>
	</aside>
);
export default Sidebar;
