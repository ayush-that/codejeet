"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface TopicDropdownProps {
  options: string[];
  selectedOptions: string[];
  setSelectedOptions: (options: string[]) => void;
  placeholder?: string;
}

type MenuModule = typeof import("./TopicDropdownMenu");

export function createMenuLoader(
  loader: () => Promise<MenuModule> = () => import("./TopicDropdownMenu")
): () => Promise<MenuModule> {
  let menuPromise: Promise<MenuModule> | null = null;
  return () => {
    menuPromise ??= loader().catch((error) => {
      // A failed chunk load must not poison the cache: the next click retries.
      menuPromise = null;
      throw error;
    });
    return menuPromise;
  };
}

export const preloadTopicDropdownMenu = createMenuLoader();

export default function TopicDropdown({
  options,
  selectedOptions,
  setSelectedOptions,
  placeholder,
}: TopicDropdownProps) {
  const [Menu, setMenu] = React.useState<MenuModule["default"] | null>(null);
  const commandId = React.useId();
  const mountedRef = React.useRef(true);
  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const toggleOption = (option: string) => {
    if (selectedOptions.includes(option)) {
      setSelectedOptions(selectedOptions.filter((item) => item !== option));
    } else {
      setSelectedOptions([...selectedOptions, option]);
    }
  };

  const openMenu = () => {
    preloadTopicDropdownMenu()
      .then((mod) => {
        if (mountedRef.current) setMenu(() => mod.default);
      })
      .catch(() => {
        // Chunk load failure: stay on the closed trigger so a later click retries.
      });
  };

  return (
    <div className="flex flex-col gap-2">
      {Menu ? (
        <Menu
          options={options}
          selectedOptions={selectedOptions}
          toggleOption={toggleOption}
          placeholder={placeholder}
          defaultOpen
        />
      ) : (
        <Button
          variant="outline"
          role="combobox"
          aria-controls={commandId}
          aria-expanded={false}
          className="justify-between min-w-[200px] [&>span]:line-clamp-1"
          onMouseEnter={() => void preloadTopicDropdownMenu().catch(() => {})}
          onFocus={() => void preloadTopicDropdownMenu().catch(() => {})}
          onClick={() => void openMenu()}
        >
          <span className="line-clamp-1">
            {selectedOptions.length === 0 ? placeholder : `${selectedOptions.length} selected`}
          </span>
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      )}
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
