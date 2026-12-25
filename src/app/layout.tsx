import type { ReactElement, ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "ID8NXT · Service overview",
	description: "Daily requests, errors and error rates by service.",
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
