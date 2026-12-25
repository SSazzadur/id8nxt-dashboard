import type { ReactElement } from "react";
import { LuLayers, LuSearch } from "react-icons/lu";

import { Button } from "@/components/ui/button";
import {
	Combobox,
	ComboboxTrigger,
	ComboboxContent,
	ComboboxInput,
	ComboboxList,
	ComboboxEmpty,
	ComboboxItem,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";

import type { Service } from "../shared/constants";
import { serviceIcons } from "./presentation";

type Props = {
	services: Service[];
	selected?: Service;
	choose: (service: Service | null) => void;
};

const allServices = "All services";
type Option = Service | typeof allServices;

const ServiceFilter = ({ services, selected, choose }: Props): ReactElement => {
	const value = selected ?? allServices;
	const Icon = selected ? serviceIcons[selected] : LuLayers;
	return (
		<Combobox<Option>
			items={[allServices, ...services]}
			value={value}
			autoHighlight
			onValueChange={option =>
				choose(option === allServices ? null : option)
			}
		>
			<ComboboxTrigger
				aria-label={`Service, ${value}`}
				render={
					<Button
						variant="outline"
						size="lg"
						className="w-44 max-sm:w-full"
					/>
				}
			>
				<Icon aria-hidden data-icon="inline-start" />
				<span className="flex-1 text-left">{value}</span>
			</ComboboxTrigger>
			<ComboboxContent align="end">
				<ComboboxInput
					aria-label="Search services"
					placeholder="Search services…"
					showTrigger={false}
					autoComplete="off"
				>
					<InputGroupAddon align="inline-start">
						<LuSearch aria-hidden />
					</InputGroupAddon>
				</ComboboxInput>
				<ComboboxEmpty>No matching services</ComboboxEmpty>
				<ComboboxList>
					{(option: Option) => {
						const ItemIcon =
							option === allServices
								? LuLayers
								: serviceIcons[option];
						return (
							<ComboboxItem key={option} value={option}>
								<ItemIcon aria-hidden />
								{option}
							</ComboboxItem>
						);
					}}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
};
export default ServiceFilter;
