import type { ReactElement } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const Loading = (): ReactElement => (
	<div role="status" className="flex min-h-dvh flex-col lg:flex-row">
		<span className="sr-only">Loading service usage</span>
		<div className="h-16 border-b bg-sidebar lg:h-dvh lg:w-56 lg:border-r xl:w-64" />
		<div className="mx-auto flex w-full max-w-384 flex-1 flex-col gap-6 px-4 py-6 sm:px-7 sm:py-8 xl:p-10">
			<Skeleton className="h-9 w-60" />
			<Skeleton className="h-96 sm:h-40" />
			<div className="grid gap-6 md:grid-cols-5">
				<Skeleton className="h-96 md:col-span-3" />
				<Skeleton className="h-96 md:col-span-2" />
			</div>
			<Skeleton className="h-24" />
		</div>
	</div>
);
export default Loading;
