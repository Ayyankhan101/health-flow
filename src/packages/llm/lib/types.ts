import type {
  ExtractionResult,
  Locale,
  SlotKey,
  SlotValueKind,
} from "@/packages/clinical-protocol";

export interface SlotSpec {
  key: SlotKey;
  kind: SlotValueKind;
  options?: readonly { value: string; label: string }[];
}

export interface ExtractionRequest {
  /** The patient's submitted turn, verbatim. */
  utterance: string;
  locale: Locale;
  templateId: string;
  question: {
    id: string;
    slot: SlotKey;
    kind: SlotValueKind;
    text: string;
    choices?: readonly { value: string; label: string }[];
  };
  allowedSlots: readonly SlotSpec[];
  alreadyProvided: readonly { slot: SlotKey; value: string }[];
}

export interface LlmProvider {
  readonly id: string;
  /** Throws on transport or validation failure; callers fall back to the bank. */
  extract(request: ExtractionRequest): Promise<ExtractionResult>;
}

export interface AnthropicConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export interface GroqConfig {
  apiKey: string;
  model: string;
  /** OpenAI-compatible base URL, defaults to https://api.groq.com/openai/v1 */
  baseUrl?: string;
  timeoutMs?: number;
}
