import type { Concept, ConceptSubject } from "./concept-parts/types";
import { CONCEPT_SUBJECTS } from "./concept-parts/types";
import { DESIGN_CONCEPTS } from "./concept-parts/design";
import { DEVELOPMENT_CONCEPTS } from "./concept-parts/development";
import { DATABASE_CONCEPTS } from "./concept-parts/database";
import { PROGRAMMING_CONCEPTS } from "./concept-parts/programming";
import { MANAGEMENT_CONCEPTS } from "./concept-parts/management";

export type { Concept, ConceptSubject, ConceptTable, ConceptExample } from "./concept-parts/types";
export { CONCEPT_SUBJECTS };

export const CONCEPTS: Concept[] = [
  ...DESIGN_CONCEPTS,
  ...DEVELOPMENT_CONCEPTS,
  ...DATABASE_CONCEPTS,
  ...PROGRAMMING_CONCEPTS,
  ...MANAGEMENT_CONCEPTS,
];

export const CONCEPT_COUNTS: Record<ConceptSubject, number> = CONCEPT_SUBJECTS.reduce(
  (acc, subject) => {
    acc[subject] = CONCEPTS.filter((c) => c.subject === subject).length;
    return acc;
  },
  {} as Record<ConceptSubject, number>
);
