/**
 * Second safety layer: any message the system is about to show a patient is
 * checked against diagnosis and drug vocabulary. A hit discards the generated
 * message and the caller falls back to the question bank's approved text.
 *
 * The list is deliberately about named conditions and named medicines, not
 * symptoms: "headache" is a symptom a patient may report, "migraine" is a
 * diagnosis the system must not assert.
 */
export const BLOCKED_DIAGNOSES: readonly string[] = [
  "cancer",
  "diabetes",
  "diabetic",
  "typhoid",
  "malaria",
  "dengue",
  "tuberculosis",
  "hepatitis",
  "covid",
  "pneumonia",
  "bronchitis",
  "asthma",
  "heart attack",
  "myocardial infarction",
  "stroke",
  "migraine",
  "depression",
  "depressed",
  "anxiety disorder",
  "bipolar",
  "schizophrenia",
  "epilepsy",
  "kidney failure",
  "liver failure",
  "anemia",
  "anaemia",
  "thyroid",
  "ulcer",
  "appendicitis",
  "infection",
  "تشخیص",
];

export const BLOCKED_DRUGS: readonly string[] = [
  "paracetamol",
  "panadol",
  "calpol",
  "ibuprofen",
  "brufen",
  "aspirin",
  "disprin",
  "amoxicillin",
  "augmentin",
  "azithromycin",
  "ciprofloxacin",
  "metformin",
  "insulin",
  "omeprazole",
  "cetirizine",
  "loratadine",
  "prednisolone",
  "diazepam",
  "sertraline",
  "fluoxetine",
  "risperidone",
  "antibiotic",
  "painkiller",
  "پیناڈول",
  "اینٹی بائیوٹک",
  "duawa",
  "dawa lein",
  "دوا لیں",
];

const LATIN_TERM = /^[a-z0-9 ]+$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mentions(text: string, term: string): boolean {
  const normalized = text.normalize("NFC").toLowerCase();
  if (LATIN_TERM.test(term)) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}s?([^a-z0-9]|$)`, "i");
    return pattern.test(normalized);
  }
  return normalized.includes(term.normalize("NFC").toLowerCase());
}

/** Returns the first blocked term found, or null when the text is safe. */
export function findUnsafeContent(
  text: string,
): { term: string; kind: "diagnosis" | "drug" } | null {
  for (const term of BLOCKED_DRUGS) {
    if (mentions(text, term)) {
      return { term, kind: "drug" };
    }
  }
  for (const term of BLOCKED_DIAGNOSES) {
    if (mentions(text, term)) {
      return { term, kind: "diagnosis" };
    }
  }
  return null;
}

export function isSafePatientMessage(text: string): boolean {
  return findUnsafeContent(text) === null;
}

/** Every blocked term that stands in the text and not in what the text was made from. */
export function termsAdded(text: string, source: string): string[] {
  return [...BLOCKED_DRUGS, ...BLOCKED_DIAGNOSES].filter(
    (term) => mentions(text, term) && !mentions(source, term),
  );
}
