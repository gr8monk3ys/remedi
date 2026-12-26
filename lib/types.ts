/**
 * Shared TypeScript types and interfaces for Remedi
 */

// ============================================================================
// OpenFDA API Types
// ============================================================================

export interface DrugSearchResult {
  meta: {
    disclaimer: string;
    terms: string;
    license: string;
    last_updated: string;
    results: {
      skip: number;
      limit: number;
      total: number;
    };
  };
  results: FdaDrugResult[];
}

export interface FdaDrugResult {
  openfda: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
    product_type?: string[];
    route?: string[];
    substance_name?: string[];
    rxcui?: string[];
    spl_id?: string[];
    spl_set_id?: string[];
    package_ndc?: string[];
    ndc?: string[];
    application_number?: string[];
    unii?: string[];
  };
  purpose?: string[];
  indications_and_usage?: string[];
  active_ingredient?: string[];
  inactive_ingredient?: string[];
  warnings?: string[];
  dosage_and_administration?: string[];
  drug_interactions?: string[];
  contraindications?: string[];
  adverse_reactions?: string[];
  id: string;
}

export interface ProcessedDrug {
  id: string;
  fdaId: string;
  /**
   * Display name. FDA labels are brand-first, so this is "COUMADIN" as often
   * as it is "Warfarin" — which is why it is not a safety signal on its own.
   */
  name: string;
  /**
   * The substance's generic name, when the source knows it.
   *
   * Safety policy is keyed on generic names, so this is the field that decides
   * whether a drug is recognised as e.g. an anticoagulant. OpenFDA supplies it
   * on nearly every label; it used to be read and thrown away.
   */
  genericName?: string;
  /** RxNorm concept ids, when the source supplies them. */
  rxcui?: string[];
  /** FDA unique ingredient identifiers, when the source supplies them. */
  unii?: string[];
  description: string;
  category: string;
  ingredients: string[];
  benefits: string[];
  usage?: string;
  warnings?: string;
  interactions?: string;
  similarityScore?: number;
}

// ============================================================================
// Natural Remedy Types
// ============================================================================

export interface NaturalRemedy {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  category: string;
  matchingNutrients: string[];
  similarityScore: number;
  /** How the remedy relates to the drug: Alternative, Complementary or Supportive. */
  replacementType?: string;
  /**
   * Set when the remedy acts on the same thing as the drug it was found for.
   * It outranks `replacementType`: such a remedy is never shown as something
   * to take alongside the medication. See lib/combination-caution.ts.
   */
  caution?: CombinationCaution;
}

export interface DetailedRemedy extends NaturalRemedy {
  usage: string;
  dosage: string;
  precautions: string;
  scientificInfo: string;
  references: Reference[];
  relatedRemedies: RelatedRemedy[];
  /** Strength of scientific evidence: Strong, Moderate, Limited, Traditional. */
  evidenceLevel?: string | null;
}

export interface Reference {
  title: string;
  url: string;
}

export interface RelatedRemedy {
  id: string;
  name: string;
}

// ============================================================================
// Database Types (matching Prisma schema)
// ============================================================================

/**
 * Pharmaceutical type from database (PostgreSQL native arrays)
 */
export interface Pharmaceutical {
  id: string;
  fdaId: string | null;
  name: string;
  description: string | null;
  category: string;
  ingredients: string[];
  benefits: string[];
  usage: string | null;
  warnings: string | null;
  interactions: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * NaturalRemedy type from database (PostgreSQL native arrays)
 */
export interface NaturalRemedyDB {
  id: string;
  name: string;
  description: string | null;
  category: string;
  ingredients: string[];
  benefits: string[];
  imageUrl: string | null;
  usage: string | null;
  dosage: string | null;
  precautions: string | null;
  scientificInfo: string | null;
  references: string[];
  relatedRemedies: string[];
  sourceUrl: string | null;
  evidenceLevel: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * NaturalRemedyMapping type from database (PostgreSQL native arrays)
 */
export interface NaturalRemedyMapping {
  id: string;
  pharmaceuticalId: string;
  naturalRemedyId: string;
  similarityScore: number;
  matchingNutrients: string[];
  /** Always present since the column was made non-null; see remedy-matcher. */
  replacementType: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// Search & Filter Types
// ============================================================================

export interface SearchParams {
  query: string;
  category?: string;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  remedies: NaturalRemedy[];
  total: number;
  hasMore: boolean;
}

export interface FilterOptions {
  categories: string[];
  nutrients: string[];
  evidenceLevels: string[];
}

// ============================================================================
// User Favorites Types
// ============================================================================

export interface FavoriteRemedy {
  id: string;
  name: string;
  category: string;
}

// ============================================================================
// Component Prop Types
// ============================================================================

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export interface FilterProps {
  selectedCategories: string[];
  selectedNutrients: string[];
  onCategoryChange: (categories: string[]) => void;
  onNutrientChange: (nutrients: string[]) => void;
  availableCategories: string[];
  availableNutrients: string[];
}

export interface SearchComponentProps {
  initialQuery?: string;
  onSearch?: (query: string) => void;
}

// ============================================================================
// Utility Types
// ============================================================================

export type ReplacementType = "Alternative" | "Complementary" | "Supportive";

/**
 * A remedy that acts on the same thing as the searched medication.
 *
 * "same-effect": its own properties act on `effect`, so taking both may add up.
 * "precaution": only its precautions warn about `effect` or name medicines
 * like the searched one.
 */
export interface CombinationCaution {
  kind: "same-effect" | "precaution";
  /** Plain words for what both act on, e.g. "blood pressure". */
  effect: string;
}
export type EvidenceLevel = "Strong" | "Moderate" | "Limited" | "Traditional";

/**
 * Parsed types are now identical to their base types since PostgreSQL
 * uses native arrays. Kept as aliases for backward compatibility.
 */
export type ParsedPharmaceutical = Pharmaceutical;

export type ParsedNaturalRemedy = Omit<
  NaturalRemedyDB,
  "references" | "relatedRemedies"
> & {
  references: string[] | Reference[];
  relatedRemedies: string[] | RelatedRemedy[];
};

export type ParsedRemedyMapping = NaturalRemedyMapping;
