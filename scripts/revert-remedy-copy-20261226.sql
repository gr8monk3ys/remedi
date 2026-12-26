-- Undo prisma/migrations/20261226000000_remove_drug_comparison_claims.
--
-- Prisma has no down migrations, so this restores the old scientificInfo text
-- by hand. Each UPDATE only touches a row that still holds exactly the text
-- the migration wrote, so a row edited since is left alone and running this
-- twice changes nothing the second time. It does not unrecord the migration,
-- so the next deploy will not run it again.
--
--   bunx prisma db execute --file scripts/revert-remedy-copy-20261226.sql
--
-- with DATABASE_URL pointing at the database to restore.

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Extensive research demonstrates anti-inflammatory effects comparable to some medications.'
WHERE "name" = 'Curcumin (Standardized)'
  AND "scientificInfo" = 'Studied for anti-inflammatory effects in laboratory and clinical research.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Clinical trials show blood pressure-lowering effects comparable to some medications.'
WHERE "name" = 'Oleuropein'
  AND "scientificInfo" = 'Clinical trials have measured its effect on blood pressure.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Hyperforin inhibits reuptake of serotonin, dopamine, norepinephrine, GABA, and glutamate. Comparable to SSRIs for mild-moderate depression.'
WHERE "name" = 'St. Johns Wort (Hypericum perforatum)'
  AND "scientificInfo" = 'Hyperforin inhibits reuptake of serotonin, dopamine, norepinephrine, GABA, and glutamate. Studied in trials for mild-to-moderate depression.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Saffron constituents modulate serotonin reuptake and have antioxidant effects. Comparable to some antidepressants in trials.'
WHERE "name" = 'Saffron (Crocus sativus)'
  AND "scientificInfo" = 'Saffron constituents modulate serotonin reuptake and have antioxidant effects. Studied in trials for depressive symptoms.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Berberine activates AMPK, improving glucose and lipid metabolism. Comparable to metformin in some studies.'
WHERE "name" = 'Berberine'
  AND "scientificInfo" = 'Berberine activates AMPK, improving glucose and lipid metabolism. Studied in trials measuring blood sugar.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Anthocyanins have ACE-inhibitory activity. Studies show significant blood pressure reduction comparable to some medications.'
WHERE "name" = 'Hibiscus'
  AND "scientificInfo" = 'Anthocyanins have ACE-inhibitory activity. Studies have measured its effect on blood pressure.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Linalool modulates GABA receptors and serotonin transporters. Silexan has shown efficacy comparable to benzodiazepines.'
WHERE "name" = 'Lavender'
  AND "scientificInfo" = 'Linalool modulates GABA receptors and serotonin transporters. Silexan, an oral lavender oil preparation, has been studied in trials for anxiety.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'SAMe is a methyl donor involved in neurotransmitter synthesis, cartilage formation, and liver metabolism. Comparable to antidepressants in trials.'
WHERE "name" = 'SAMe (S-Adenosyl-L-Methionine)'
  AND "scientificInfo" = 'SAMe is a methyl donor involved in neurotransmitter synthesis, cartilage formation, and liver metabolism. Studied in trials for depression.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Carnosic acid is a potent antioxidant. Rosemary oil may promote hair growth comparable to minoxidil.'
WHERE "name" = 'Rosemary'
  AND "scientificInfo" = 'Carnosic acid is a potent antioxidant. Rosemary oil has been studied for hair growth.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Some studies show reduction in oral bacteria comparable to chlorhexidine.'
WHERE "name" = 'Oil Pulling (Sesame/Coconut)'
  AND "scientificInfo" = 'Some studies have measured oral bacteria counts after oil pulling.';
