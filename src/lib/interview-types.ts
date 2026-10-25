import type { Locale } from "@/packages/clinical-protocol";

export interface QuestionPayload {
  id: string;
  slot: string;
  kind: string;
  text: string;
  helper?: string;
  choices?: { value: string; label: string }[];
  min?: number;
  max?: number;
}

export interface EscalationPayload {
  severity: "emergency" | "urgent";
  title: string;
  body: string;
  instruction?: string;
  numbers?: string;
}

export interface InterviewViewData {
  ok: true;
  sessionId: string;
  status: string;
  locale: Locale;
  templateId: string;
  templateName: string;
  doctorName: string;
  clinicName: string;
  patientName: string;
  scheduledFor: string;
  needsConsent: boolean;
  consentVersion: string;
  question: QuestionPayload | null;
  progress: { answered: number; total: number };
  completed: boolean;
  reportReady: boolean;
  escalation: EscalationPayload | null;
  voiceEnabled: boolean;
  retention: { audioDays: number; transcriptDays: number };
}

export type InterviewViewResult =
  | InterviewViewData
  | { ok: false; reason: "invalid" | "expired" | "completed" };
