export const regions = {
	"auth-api": "ap-south-1",
	"payments-api": "ap-south-1",
	search: "ap-southeast-1",
	notifications: "ap-south-1",
	reports: "eu-west-1",
	"media-resize": "us-east-1",
	"web-gateway": "ap-south-1",
	ledger: "ap-south-1",
} as const;

export type Service = keyof typeof regions;

export const services = Object.keys(regions) as Service[];

export const dayMs = 86400000;

export const baselineDays = 7;
