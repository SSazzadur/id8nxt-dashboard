import type { ReactElement, ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const title = "ID8NXT · Service overview";
const description =
	"Daily requests, error rates and trends across eight services.";

const socialImage = {
	url: "/service-overview.png",
	width: 1200,
	height: 630,
	alt: "ID8NXT service usage dashboard with a blue wave illustration",
};

export const metadata: Metadata = {
	metadataBase: new URL("https://id8nxt-dashboard.vercel.app"),
	title,
	description,
	openGraph: {
		type: "website",
		title,
		description,
		images: [socialImage],
	},
	twitter: {
		card: "summary_large_image",
		title,
		description,
		images: [socialImage],
	},
};

const RootLayout = ({ children }: { children: ReactNode }): ReactElement => {
	return (
		<html
			lang="en"
			suppressHydrationWarning
			className={`${geistSans.variable} h-full antialiased`}
		>
			<body className="min-h-full flex flex-col">
				<ThemeProvider
					attribute="class"
					defaultTheme="dark"
					disableTransitionOnChange
				>
					{children}
				</ThemeProvider>
			</body>
		</html>
	);
};

export default RootLayout;
