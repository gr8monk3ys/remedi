import { Badge } from "@/components/ui/badge";
import { FavoriteToggle } from "@/components/remedy/FavoriteToggle";
import { EvidenceBadge } from "@/components/remedy/EvidenceBadge";

interface RemedyHeroProps {
  id: string;
  name: string;
  description: string;
  category: string;
  matchingNutrients: string[];
  evidenceLevel?: string | null;
}

/**
 * No relevance figure here. Relevance belongs to a Remedy Mapping, a drug and
 * a remedy together; this page has no drug, and every catalogue remedy used to
 * read "100%" on it.
 */
export function RemedyHero({
  id,
  name,
  description,
  category,
  matchingNutrients,
  evidenceLevel,
}: RemedyHeroProps) {
  return (
    <header className="mb-10">
      <h1 className="text-6xl font-extrabold leading-[0.9] sm:text-7xl md:text-8xl">
        {name}
      </h1>
      <p className="mt-4 max-w-[60ch] text-lg leading-relaxed">{description}</p>
      <p className="mt-2 max-w-[60ch] text-lg leading-relaxed">
        These are traditional and studied uses, not a proven treatment, and the
        evidence for many of them is limited. Check with your doctor or
        pharmacist before using it.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="text-sm font-semibold">{category}</p>
        <EvidenceBadge level={evidenceLevel} />
        {matchingNutrients.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="mr-0.5">Nutrients:</span>
            {matchingNutrients.map((nutrient) => (
              <Badge key={nutrient} variant="secondary">
                {nutrient}
              </Badge>
            ))}
          </div>
        )}
        <FavoriteToggle remedyId={id} remedyName={name} />
      </div>
    </header>
  );
}
