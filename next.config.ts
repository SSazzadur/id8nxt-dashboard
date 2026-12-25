import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	devIndicators: false,
	reactCompiler: true,
	turbopack: {
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
};

export default nextConfig;
