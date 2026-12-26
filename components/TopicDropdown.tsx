"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";

interface TopicDropdownProps {
  options: string[];
  selectedOptions: string[];
  setSelectedOptions: (options: string[]) => void;
  placeholder?: string;
}

export default function TopicDropdown({
  options,
  selectedOptions,
  setSelectedOptions,
  placeholder,
}: TopicDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const commandId = React.useId();
  const selectedSet = React.useMemo(() => new Set(selectedOptions), [selectedOptions]);

  const toggleOption = (option: string) => {
    if (selectedSet.has(option)) {
      setSelectedOptions(selectedOptions.filter((item) => item !== option));
    } else {
      setSelectedOptions([...selectedOptions, option]);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-controls={commandId}
            aria-expanded={open}
            className="justify-between min-w-[200px] [&>span]:line-clamp-1"
          >
            <span className="line-clamp-1">
              {selectedOptions.length === 0 ? placeholder : `${selectedOptions.length} selected`}
            </span>
            <ChevronDown className="h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[300px] p-0">
          {open && (
            <Command id={commandId}>
              <CommandInput placeholder={`Search ${(placeholder || "topics").toLowerCase()}...`} />
              <CommandEmpty>No results found.</CommandEmpty>
              <CommandGroup className="max-h-[300px] overflow-y-auto p-0">
                {options.map((option) => (
                  <CommandItem
                    key={option}
                    value={option}
                    onSelect={() => {
                      toggleOption(option);
                    }}
                    className="px-3"
                  >
                    {option}
                    {selectedSet.has(option) && <Check className="ml-auto h-4 w-4" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </Command>
          )}
        </PopoverContent>
      </Popover>
      {selectedOptions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedOptions.map((option) => (
            <Badge
              key={option}
              variant="secondary"
              className="cursor-pointer"
              onClick={() => toggleOption(option)}
            >
              {option}
              <span className="ml-1 text-xs">×</span>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
