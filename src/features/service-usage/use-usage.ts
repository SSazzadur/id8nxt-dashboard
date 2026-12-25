import { QueryClient, useQuery } from "@tanstack/react-query";
import { parseAsNativeArrayOf, parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";

import { fetchUsage, UsageRequestError } from "./shared/fetch-usage";
import {
	resolveUsageFilters,
	serializeUsageFilters,
	usageKey,
} from "./shared/usage-filters";
import type { InitialUsage } from "./shared/usage-response";

// Keep repeated URL fields visible to validation, including on Back/Forward.
const values = parseAsNativeArrayOf(parseAsString);
const parsers = { service: values, from: values, to: values };

export const useUsage = (initial: InitialUsage) => {
	const [params, setParams] = useQueryStates(parsers, {
		history: "push",
		shallow: true,
		scroll: false,
	});
	const [client] = useState(() => {
		const cache = new QueryClient();
		if (initial.data)
			cache.setQueryData(usageKey(initial.data.filters), initial.data);
		return cache;
	});
	const [bounds, setBounds] = useState(initial.data?.bounds);
	// Until a successful response supplies bounds, keep server corrections
	// scoped to the URL that produced them.
	const url = serializeUsageFilters(params);
	const [correction, setCorrection] = useState({
		url,
		fields: initial.rejected,
	});
	const { filters, rejected } = resolveUsageFilters(
		params,
		bounds,
		correction.url === url ? correction.fields : [],
	);
	const search = serializeUsageFilters(filters);

	// Suppress an automatic duplicate after a failed server render.
	const [failedSearch, setFailedSearch] = useState(
		initial.data ? null : search,
	);
	const enabled = failedSearch !== search || !!bounds;

	const query = useQuery(
		{
			queryKey: usageKey(filters),
			queryFn: async ({ signal }) => {
				try {
					const data = await fetchUsage(search, { signal });
					if (!signal.aborted && !bounds) setBounds(data.bounds);
					return data;
				} catch (error) {
					if (
						!signal.aborted &&
						error instanceof UsageRequestError &&
						error.status === 400
					) {
						setCorrection({
							url,
							fields: [...rejected, ...error.fields],
						});
					}
					throw error;
				}
			},
			enabled,
			staleTime: Infinity,
			retry: false,
			refetchOnWindowFocus: false,
			refetchOnReconnect: false,
		},
		client,
	);

	const retry = (): void => {
		if (!enabled) setFailedSearch(null);
		else void query.refetch();
	};
	return {
		data: query.data,
		pending: query.isFetching,
		bounds,
		filters,
		rejected,
		setParams,
		retry,
	};
};
