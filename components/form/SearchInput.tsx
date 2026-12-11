"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePlaceSearch } from "@/lib/hooks/usePlaces";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import { Loader2, Search } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import PlaceSearchItem from "./PlaceSearchItem";

export default function SearchInput() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const clearTimerOnUnmount = useCallback(
    () => () => clearTimeout(timerRef.current),
    [],
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setQuery(next);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setDebouncedQuery(next), 700);
  };

  const { data, isFetching, isError, error } = usePlaceSearch(debouncedQuery);

  const results = data ?? [];
  const searched = debouncedQuery.trim().length >= 2;

  return (
    <div className="space-y-4">
      <div className="relative" ref={clearTimerOnUnmount}>
        <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
        <Input
          type="text"
          placeholder="Search a place..."
          value={query}
          onChange={handleChange}
          className="pl-9"
        />
      </div>

      {isFetching && (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
        </div>
      )}

      {isError && (
        <p role="alert" className="text-center text-sm text-red-600 py-4">
          {apiErrorMessage(error)}
        </p>
      )}

      {results.length > 0 && (
        <Card className="border-0 shadow-none">
          <CardContent className="p-0 overflow-hidden relative border rounded-xl">
            <div className="max-h-64 overflow-y-auto">
              {results.map((place, index) => (
                <PlaceSearchItem
                  key={place.id ?? `${place.osmType}-${place.osmId}-${index}`}
                  place={place}
                  isFirst={index === 0}
                  isLast={index === results.length - 1}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {searched && !isFetching && !isError && results.length === 0 && (
        <p className="text-center text-sm text-gray-500 py-4">No results found</p>
      )}
    </div>
  );
}
