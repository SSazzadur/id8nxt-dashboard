import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactElement } from "react";

import { initialUsage } from "@/features/service-usage/server/initial-usage";
import type { PageQuery } from "@/features/service-usage/shared/usage-filters";
import UsageSummary from "@/features/service-usage/usage-summary";

const Home = async ({
	searchParams,
}: {
	searchParams: Promise<PageQuery>;
}): Promise<ReactElement> => {
	const initial = await initialUsage(await searchParams);

	return (
		<NuqsAdapter>
			<UsageSummary initial={initial}>
				<h1 className="text-2xl font-semibold tracking-tight">
					Service overview
				</h1>
			</UsageSummary>
		</NuqsAdapter>
	);
};

export default Home;
