import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import {
	UsageDataError,
	reconcileServiceUsage,
	type ServiceUsage,
} from "./reconcile-service-usage";

export const loadServiceUsage = async (): Promise<ServiceUsage> => {
	const configured = process.env.SERVICE_USAGE_JSON;

	if (configured !== undefined) {
		return reconcileServiceUsage(configured);
	}

	const path = join(process.cwd(), "src/data/service-usage.json");
	let input: string;

	try {
		input = await readFile(path, "utf8");
	} catch {
		throw new UsageDataError(
			"Unable to read usage data. Check that the dataset is installed and readable.",
		);
	}

	return reconcileServiceUsage(input);
};
