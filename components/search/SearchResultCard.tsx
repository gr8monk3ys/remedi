"use client";

import { memo } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, GitCompare, Check } from "lucide-react";
import { useCompare } from "@/lib/context/CompareContext";
import { Badge } from "@/components/ui/badge";
import { ReplacementTypeBadge } from "@/components/remedy/ReplacementTypeBadge";
import { mappingLabel } from "@/lib/replacement-type";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SearchResult } from "./types";

/** Plain-language meaning of each replacement type, shown on hover. */
interface SearchResultCardProps {
  result: SearchResult;
  isFavorite: boolean;
  isLoading: boolean;
  onFavoriteToggle: (
    e: React.MouseEvent,
    remedyId: string,
    remedyName: string,
  ) => void;
  onViewDetails: (remedyId: string) => void;
}

export const SearchResultCard = memo(function SearchResultCard({
  result,
  isFavorite,
  isLoading,
  onFavoriteToggle,
  onViewDetails,
}: SearchResultCardProps) {
  const { isInComparison, addToCompare, removeFromCompare, isFull, maxItems } =
    useCompare();
  const isComparing = isInComparison(result.id);
  const label = mappingLabel(result.replacementType, result.caution);

  const handleCompareToggle = (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (isComparing) {
      removeFromCompare(result.id);
    } else {
      addToCompare({
        id: result.id,
        name: result.name,
        category: result.category,
        imageUrl: result.imageUrl,
      });
    }
  };

  return (
    <article
      data-search-result-card
      className={cn(
        "flex cursor-pointer flex-col overflow-hidden rounded-lg border-2 border-card bg-card transition-colors hover:border-foreground sm:flex-row",
        isComparing && "border-primary",
      )}
      onClick={() => onViewDetails(result.id)}
    >
      {/* The sticker comes first and says its own limit, so a merely
          supportive suggestion can never read as a genuine alternative to
          someone's medication. */}
      {label && (
        <div
          className={cn(
            "shrink-0 px-4 py-3 sm:w-52 sm:p-5",
            label.badgeClassName,
          )}
        >
          <ReplacementTypeBadge
            type={result.replacementType}
            caution={result.caution}
            className="condensed p-0 text-2xl font-extrabold leading-none"
          />
          <p className="mt-1 text-sm leading-snug sm:mt-2">{label.limit}</p>
        </div>
      )}

      <div className="flex min-w-0 flex-1 gap-4 p-4 sm:p-5">
        {result.imageUrl && (
          <Image
            src={result.imageUrl}
            alt={result.name}
            width={72}
            height={72}
            className="h-18 w-18 shrink-0 rounded-sm object-cover"
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {/* A real link, so opening a result is reachable by keyboard
                  and screen reader — the card's onClick is mouse-only. */}
              <Link
                href={`/remedy/${result.id}`}
                onClick={(e) => e.stopPropagation()}
                className="underline-offset-4 hover:underline"
              >
                <h3 className="text-2xl font-extrabold leading-none sm:text-3xl">
                  {result.name}
                </h3>
              </Link>
              {result.category && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {result.category}
                </p>
              )}
            </div>
            <div className="-mr-2 -mt-2 flex shrink-0 items-center">
              <Button
                data-compare-button
                variant="ghost"
                size="icon"
                onClick={handleCompareToggle}
                disabled={!isComparing && isFull}
                aria-label={
                  isComparing ? "Remove from comparison" : "Add to comparison"
                }
                title={
                  isComparing
                    ? "Remove from comparison"
                    : isFull
                      ? `Comparison list is full (max ${maxItems})`
                      : "Add to comparison"
                }
              >
                {isComparing ? (
                  <Check className="text-primary" />
                ) : (
                  <GitCompare />
                )}
              </Button>
              <Button
                data-favorite-button
                variant="ghost"
                size="icon"
                onClick={(e) => onFavoriteToggle(e, result.id, result.name)}
                disabled={isLoading}
                aria-label={
                  isFavorite ? "Remove from favorites" : "Add to favorites"
                }
              >
                <Heart
                  className={cn(isFavorite && "fill-primary text-primary")}
                />
              </Button>
            </div>
          </div>

          {result.description && (
            <p className="mt-2 line-clamp-2 max-w-[68ch] text-base">
              {result.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {/* Ingredient and property similarity: informational only. */}
            {/* No relevance score beside a caution: a percentage next to
                "same effect as your medication" reads as a recommendation. */}
            {result.similarityScore !== undefined && !result.caution && (
              <span
                className="tabular font-semibold"
                title="Relevance reflects shared ingredients and properties — it is informational only and is not a measure of medical effectiveness."
              >
                {(result.similarityScore * 100).toFixed(0)}% relevance
              </span>
            )}
            {result.matchingNutrients.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground">Nutrients:</span>
                {result.matchingNutrients.map((nutrient) => (
                  <Badge key={nutrient} variant="secondary">
                    {nutrient}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});
