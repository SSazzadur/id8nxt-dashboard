export const serviceRegions = {
	"auth-api": "ap-south-1",
	ledger: "ap-south-1",
	"media-resize": "us-east-1",
	notifications: "ap-south-1",
	"payments-api": "ap-south-1",
	reports: "eu-west-1",
	search: "ap-southeast-1",
	"web-gateway": "ap-south-1",
} as const;

export type Service = keyof typeof serviceRegions;

export const services = Object.keys(serviceRegions) as Service[];

export const baselineDays = 7;
