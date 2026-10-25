# Reports are assembled from slots, and every item cites an utterance

Status: accepted

The report is built by deterministic code from the slot values the interview collected; the language model only proposes slot extractions and selects from an allow-listed question bank, and each proposed value must quote the patient's utterance verbatim or it is discarded. An item that cannot be traced to an utterance renders as unverified rather than as fact. Free-text LLM report writing was rejected: it cannot be audited, it invites invention, and it cannot be corrected item by item by a doctor.

## Consequences

A degraded or unavailable model still produces a complete interview and a report, because the question bank and the assembler are independent of it.
