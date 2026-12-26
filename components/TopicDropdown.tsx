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

// Tracks a click that is still waiting on the menu chunk. Escape, blur, or
// unmount before the load resolves cancels the pop-open while still mounting
// the menu closed so future clicks are instant.
export function createPendingOpenTracker() {
  let pending = false;
  return {
    markPending() {
      pending = true;
    },
    cancel() {
      pending = false;
    },
    consume() {
      const value = pending;
      pending = false;
      return value;
    },
  };
}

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
  const [initialOpen, setInitialOpen] = React.useState(false);
  const [pendingOpen] = React.useState(() => createPendingOpenTracker());
  const commandId = React.useId();
  const selectedSet = React.useMemo(() => new Set(selectedOptions), [selectedOptions]);
  const mountedRef = React.useRef(true);
  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pendingOpen.cancel();
    };
  }, [pendingOpen]);

  const toggleOption = (option: string) => {
    if (selectedSet.has(option)) {
      setSelectedOptions(selectedOptions.filter((item) => item !== option));
    } else {
      setSelectedOptions([...selectedOptions, option]);
    }
  };

  const openMenu = () => {
    pendingOpen.markPending();
    preloadTopicDropdownMenu()
      .then((mod) => {
        if (!mountedRef.current) return;
        // If the user pressed Escape or moved focus away while the chunk was
        // loading, mount the menu closed: future clicks open it instantly
        // instead of popping open unexpectedly long after the intent is gone.
        const shouldOpen = pendingOpen.consume();
        setInitialOpen(shouldOpen);
        setMenu(() => mod.default);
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
          defaultOpen={initialOpen}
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
          onBlur={() => pendingOpen.cancel()}
          onKeyDown={(event) => {
            if (event.key === "Escape") pendingOpen.cancel();
          }}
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
