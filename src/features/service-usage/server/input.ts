import { reconcile, type RecordSet } from "./records";
import { createDemoRows } from "./demo";

type Source = {
	demo: boolean;
	usage: RecordSet;
};

type Input = {
	hosted: boolean;
	review: boolean;
	value?: string;
	local: () => Promise<string | undefined>;
};

const demoSource = (): Source => ({
	demo: true,
	usage: reconcile(createDemoRows()),
});

export const resolveInput = async ({
	hosted,
	review,
	value,
	local,
}: Input): Promise<Source> => {
	// A public deployment must ignore private inputs even if they are present.
	if (hosted && !review) {
		return demoSource();
	}

	const raw = hosted ? value : await local();

	if (raw !== undefined) {
		return { demo: false, usage: reconcile(JSON.parse(raw)) };
	}

	if (review) {
		throw new Error("Required input missing");
	}

	return demoSource();
};
