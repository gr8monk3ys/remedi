-- Remove drug-comparison efficacy claims from remedy copy.
--
-- Lines such as "blood pressure reduction comparable to some medications" on
-- Hibiscus read as a reason to swap or stack a remedy with a prescription.
-- Each now states what was studied, with no comparison to a drug. The seed
-- data carries the same text; the seed never updates an existing row, so the
-- live rows are changed here. Each UPDATE matches the old text exactly, so a
-- row someone has since edited by hand is left alone.

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Studied for anti-inflammatory effects in laboratory and clinical research.'
WHERE "name" = 'Curcumin (Standardized)'
  AND "scientificInfo" = 'Extensive research demonstrates anti-inflammatory effects comparable to some medications.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Clinical trials have measured its effect on blood pressure.'
WHERE "name" = 'Oleuropein'
  AND "scientificInfo" = 'Clinical trials show blood pressure-lowering effects comparable to some medications.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Hyperforin inhibits reuptake of serotonin, dopamine, norepinephrine, GABA, and glutamate. Studied in trials for mild-to-moderate depression.'
WHERE "name" = 'St. Johns Wort (Hypericum perforatum)'
  AND "scientificInfo" = 'Hyperforin inhibits reuptake of serotonin, dopamine, norepinephrine, GABA, and glutamate. Comparable to SSRIs for mild-moderate depression.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Saffron constituents modulate serotonin reuptake and have antioxidant effects. Studied in trials for depressive symptoms.'
WHERE "name" = 'Saffron (Crocus sativus)'
  AND "scientificInfo" = 'Saffron constituents modulate serotonin reuptake and have antioxidant effects. Comparable to some antidepressants in trials.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Berberine activates AMPK, improving glucose and lipid metabolism. Studied in trials measuring blood sugar.'
WHERE "name" = 'Berberine'
  AND "scientificInfo" = 'Berberine activates AMPK, improving glucose and lipid metabolism. Comparable to metformin in some studies.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Anthocyanins have ACE-inhibitory activity. Studies have measured its effect on blood pressure.'
WHERE "name" = 'Hibiscus'
  AND "scientificInfo" = 'Anthocyanins have ACE-inhibitory activity. Studies show significant blood pressure reduction comparable to some medications.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Linalool modulates GABA receptors and serotonin transporters. Silexan, an oral lavender oil preparation, has been studied in trials for anxiety.'
WHERE "name" = 'Lavender'
  AND "scientificInfo" = 'Linalool modulates GABA receptors and serotonin transporters. Silexan has shown efficacy comparable to benzodiazepines.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'SAMe is a methyl donor involved in neurotransmitter synthesis, cartilage formation, and liver metabolism. Studied in trials for depression.'
WHERE "name" = 'SAMe (S-Adenosyl-L-Methionine)'
  AND "scientificInfo" = 'SAMe is a methyl donor involved in neurotransmitter synthesis, cartilage formation, and liver metabolism. Comparable to antidepressants in trials.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Carnosic acid is a potent antioxidant. Rosemary oil has been studied for hair growth.'
WHERE "name" = 'Rosemary'
  AND "scientificInfo" = 'Carnosic acid is a potent antioxidant. Rosemary oil may promote hair growth comparable to minoxidil.';

UPDATE "NaturalRemedy"
SET "scientificInfo" = 'Some studies have measured oral bacteria counts after oil pulling.'
WHERE "name" = 'Oil Pulling (Sesame/Coconut)'
  AND "scientificInfo" = 'Some studies show reduction in oral bacteria comparable to chlorhexidine.';
