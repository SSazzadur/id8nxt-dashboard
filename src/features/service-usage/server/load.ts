import "server-only";
import { readFile } from "node:fs/promises";
import { resolveInput } from "./input";

const local = async (): Promise<string | undefined> => {
	try {
		return await readFile("src/data/service-usage.json", "utf8");
	} catch (error) {
		if (
			error instanceof Error &&
			"code" in error &&
			error.code === "ENOENT"
		)
			return undefined;
		throw error;
	}
};

export const loadUsage = () =>
	resolveInput({
		local,
		hosted: process.env.VERCEL === "1",
		review: process.env.USAGE_MODE === "review",
		value: process.env.SERVICE_USAGE_JSON,
	});
