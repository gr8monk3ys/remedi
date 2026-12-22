"use client";

import { useCallback, useRef, useEffect } from "react";
import { Search as SearchIcon, X as XIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface SearchInputProps {
  query: string;
  setQuery: (query: string) => void;
  /** Runs a search; pass a query to search it directly instead of the
   * debounced `query` state, which may not have flushed yet. */
  onSearch: (searchQuery?: string) => void;
  useAiSearch: boolean;
  setUseAiSearch: (value: boolean) => void;
  aiSearchAvailable: boolean;
  suggestions?: string[];
}

const DEFAULT_SUGGESTIONS = [
  "Vitamin D",
  "Ibuprofen",
  "Melatonin",
  "Omega-3",
  "Tylenol",
];

export function SearchInput({
  query,
  setQuery,
  onSearch,
  useAiSearch,
  setUseAiSearch,
  aiSearchAvailable,
  suggestions = DEFAULT_SUGGESTIONS,
}: SearchInputProps) {
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMountRef = useRef(true);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }

    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }

    if (query.trim().length >= 2) {
      debounceTimeoutRef.current = setTimeout(() => {
        onSearch();
      }, 400);
    }

    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, [query, onSearch]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        if (debounceTimeoutRef.current) {
          clearTimeout(debounceTimeoutRef.current);
        }
        onSearch();
      }
    },
    [onSearch],
  );

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
      setQuery(suggestion);
      // Search the suggestion directly. Deferring to onSearch() would run it
      // against the *previous* query still captured in the closure, firing two
      // racing requests for different terms.
      onSearch(suggestion);
    },
    [setQuery, onSearch],
  );

  return (
    <div className="w-full space-y-4">
      {/* Search Input */}
      <div className="relative">
        <SearchIcon
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 sm:left-5 sm:h-6 sm:w-6 -translate-y-1/2 text-foreground"
          aria-hidden="true"
        />
        <Input
          name="query"
          autoComplete="off"
          type="search"
          aria-label="Search for pharmaceuticals or natural remedies"
          data-search-input
          className="h-16 rounded-lg border-foreground pl-12 pr-28 text-base placeholder:text-muted-foreground sm:pl-14 sm:pr-36 sm:text-xl [&::-webkit-search-cancel-button]:hidden"
          placeholder={
            useAiSearch
              ? "Describe your needs naturally…"
              : "Search a drug or remedy…"
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
        />

        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-[5.5rem] sm:right-[6.75rem] top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Clear search"
          >
            <XIcon className="h-4 w-4" />
          </button>
        )}
        <Button
          type="button"
          data-search-button
          onClick={() => {
            if (debounceTimeoutRef.current) {
              clearTimeout(debounceTimeoutRef.current);
            }
            onSearch();
          }}
          className="absolute right-2 top-1/2 h-12 -translate-y-1/2 px-4 text-base sm:px-5 sm:text-lg"
        >
          Search
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Suggestions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm font-semibold">Try</span>
          {suggestions.map((suggestion) => {
            const isActive = query === suggestion;
            return (
              <button
                type="button"
                key={suggestion}
                className={cn(
                  "rounded-sm border px-2.5 py-1 text-sm font-semibold transition-colors",
                  isActive
                    ? "border-foreground bg-foreground text-background"
                    : "border-border-strong bg-card text-foreground hover:border-foreground",
                )}
                aria-pressed={isActive}
                onClick={() => handleSuggestionClick(suggestion)}
              >
                {suggestion}
              </button>
            );
          })}
        </div>

        {/* AI Search Toggle */}
        {aiSearchAvailable && (
          <div className="flex shrink-0 items-center gap-2">
            <Switch
              data-ai-toggle
              checked={useAiSearch}
              onCheckedChange={setUseAiSearch}
              aria-label="Toggle AI search"
            />
            <button
              type="button"
              onClick={() => setUseAiSearch(!useAiSearch)}
              className="text-sm font-semibold transition-colors hover:text-primary"
              aria-pressed={useAiSearch}
            >
              {useAiSearch ? "AI Search On" : "AI Search"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
