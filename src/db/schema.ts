import {
  bigint,
  bigserial,
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { DoctorQuestion } from "@/packages/clinical-protocol";
import { openedText, sealedBytes, sealedJson, sealedText } from "./sealed";

/** Mirrors migrations/0011_srs_mvp.sql; the SQL owns constraints and indexes. */

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

export type Role = "patient" | "doctor" | "admin";
export type Gender = "female" | "male" | "other" | "undisclosed";
export type StoredLocale = "en" | "ur" | "roman_ur" | "ps";
export type VerificationStatus = "pending" | "approved" | "rejected" | "suspended";
export type AppointmentStatus = "confirmed" | "completed" | "cancelled" | "missed";
export type SubmissionStatus = "in_progress" | "ready" | "submitted" | "discarded";
export type ReportKind = "ai" | "patient" | "doctor";
export type CallSignalKind = "join" | "offer" | "answer" | "ice" | "leave";

export const userAccount = pgTable("user_account", {
  id: id(),
  role: text("role").$type<Role>().notNull(),
  /** Sealed for a patient; write it through `storedContact`. */
  fullName: openedText("full_name").notNull(),
  email: sealedText("email"),
  mobile: sealedText("mobile"),
  /** `contactIndex` of the e-mail and mobile: how an account is found. */
  emailIndex: text("email_index"),
  mobileIndex: text("mobile_index"),
  passwordHash: text("password_hash").notNull(),
  locale: text("locale").$type<StoredLocale>().notNull().default("en"),
  active: boolean("active").notNull().default(true),
  /** When the person entered the code sent to their e-mail or mobile; null until then. */
  verifiedAt: at("verified_at"),
  createdAt: createdAt(),
});

export const contactVerification = pgTable("contact_verification", {
  id: id(),
  userId: uuid("user_id").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: at("expires_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  consumedAt: at("consumed_at"),
  createdAt: createdAt(),
});

export const userSession = pgTable("user_session", {
  id: id(),
  userId: uuid("user_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: at("expires_at").notNull(),
  revokedAt: at("revoked_at"),
  createdAt: createdAt(),
});

export const patientProfile = pgTable("patient_profile", {
  userId: uuid("user_id").primaryKey(),
  dateOfBirth: sealedText("date_of_birth"),
  gender: sealedText("gender").$type<Gender>(),
  knownConditionsCipher: text("known_conditions_cipher"),
});

export const doctorProfile = pgTable("doctor_profile", {
  userId: uuid("user_id").primaryKey(),
  specialty: text("specialty").notNull(),
  city: text("city").notNull(),
  gender: text("gender").$type<Gender>().notNull().default("undisclosed"),
  qualifications: text("qualifications").notNull(),
  registrationNumber: text("registration_number").notNull(),
  languages: text("languages").notNull(),
  yearsExperience: integer("years_experience").notNull().default(0),
  status: text("status").$type<VerificationStatus>().notNull().default("pending"),
  decidedAt: at("decided_at"),
  decidedBy: uuid("decided_by"),
});

export const doctorDocument = pgTable("doctor_document", {
  id: id(),
  doctorId: uuid("doctor_id").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  contentCipher: text("content_cipher").notNull(),
  uploadedAt: at("uploaded_at").notNull().defaultNow(),
});

/** A paper from an earlier doctor visit, added by the patient. Lists leave `content` out. */
export const patientFile = pgTable("patient_file", {
  id: id(),
  patientId: uuid("patient_id").notNull(),
  name: sealedText("name").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  content: sealedBytes("content").notNull(),
  uploadedAt: at("uploaded_at").notNull().defaultNow(),
});

/** A doctor's own list of questions. No row: the standard ones of the field. */
export const doctorQuestionSet = pgTable("doctor_question_set", {
  doctorId: uuid("doctor_id").primaryKey(),
  questions: jsonb("questions").$type<DoctorQuestion[]>().notNull(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const availabilitySlot = pgTable("availability_slot", {
  id: id(),
  doctorId: uuid("doctor_id").notNull(),
  startsAt: at("starts_at").notNull(),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  createdAt: createdAt(),
});

export const consentRecord = pgTable("consent_record", {
  id: id(),
  patientId: uuid("patient_id").notNull(),
  consentVersion: text("consent_version").notNull(),
  locale: text("locale").notNull(),
  ipHash: text("ip_hash"),
  userAgentHash: text("user_agent_hash"),
  grantedAt: at("granted_at").notNull().defaultNow(),
  withdrawnAt: at("withdrawn_at"),
});

export const symptomSubmission = pgTable("symptom_submission", {
  id: id(),
  patientId: uuid("patient_id").notNull(),
  consentRecordId: uuid("consent_record_id").notNull(),
  templateId: text("template_id").notNull(),
  locale: text("locale").$type<StoredLocale>().notNull(),
  status: text("status").$type<SubmissionStatus>().notNull().default("in_progress"),
  currentQuestionId: text("current_question_id"),
  askedQuestionIds: jsonb("asked_question_ids").$type<string[]>().notNull().default([]),
  redFlagRuleId: sealedText("red_flag_rule_id"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  submittedAt: at("submitted_at"),
  /** For the doctor: the patient's words and their English, as one encrypted map. */
  englishCipher: text("english_cipher"),
  /** The list this intake began with, when its doctor had their own. */
  questions: jsonb("questions").$type<DoctorQuestion[]>(),
});

export const utterance = pgTable("utterance", {
  id: id(),
  submissionId: uuid("submission_id").notNull(),
  consentRecordId: uuid("consent_record_id").notNull(),
  seq: integer("seq").notNull(),
  textCipher: text("text_cipher").notNull(),
  locale: text("locale").notNull(),
  questionId: text("question_id"),
  createdAt: createdAt(),
});

export const slotValue = pgTable(
  "slot_value",
  {
    submissionId: uuid("submission_id").notNull(),
    slotKey: text("slot_key").notNull(),
    status: text("status").$type<"provided" | "not_provided">().notNull(),
    answerCipher: text("answer_cipher").notNull(),
    sourceUtteranceId: uuid("source_utterance_id"),
  },
  (table) => [primaryKey({ columns: [table.submissionId, table.slotKey] })],
);

export const reportVersion = pgTable("report_version", {
  id: id(),
  submissionId: uuid("submission_id").notNull(),
  version: integer("version").notNull(),
  kind: text("kind").$type<ReportKind>().notNull(),
  authorId: uuid("author_id"),
  contentCipher: text("content_cipher").notNull(),
  createdAt: createdAt(),
});

export const appointment = pgTable("appointment", {
  id: id(),
  patientId: uuid("patient_id").notNull(),
  doctorId: uuid("doctor_id").notNull(),
  submissionId: uuid("submission_id"),
  startsAt: at("starts_at").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  status: text("status").$type<AppointmentStatus>().notNull().default("confirmed"),
  reviewedAt: at("reviewed_at"),
  /** Booked while payment was on, so the doctor sees no clinical content until `paidAt`. */
  paymentDue: boolean("payment_due").notNull().default(false),
  paidAt: at("paid_at"),
  completedAt: at("completed_at"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export type PaymentStatus = "pending" | "succeeded" | "failed";

export const payment = pgTable("payment", {
  id: id(),
  appointmentId: uuid("appointment_id").notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  status: text("status").$type<PaymentStatus>().notNull().default("pending"),
  provider: text("provider").notNull(),
  providerReference: text("provider_reference").notNull(),
  createdAt: createdAt(),
  settledAt: at("settled_at"),
});

export const consultationNote = pgTable("consultation_note", {
  id: id(),
  appointmentId: uuid("appointment_id").notNull(),
  version: integer("version").notNull(),
  authorId: uuid("author_id").notNull(),
  contentCipher: text("content_cipher").notNull(),
  createdAt: createdAt(),
});

export const prescription = pgTable("prescription", {
  id: id(),
  appointmentId: uuid("appointment_id").notNull(),
  version: integer("version").notNull(),
  doctorId: uuid("doctor_id").notNull(),
  contentCipher: text("content_cipher").notNull(),
  createdAt: createdAt(),
});

export const notification = pgTable("notification", {
  id: id(),
  userId: uuid("user_id").notNull(),
  kind: text("kind").notNull(),
  appointmentId: uuid("appointment_id"),
  readAt: at("read_at"),
  createdAt: createdAt(),
});

export const callSignal = pgTable("call_signal", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  appointmentId: uuid("appointment_id").notNull(),
  senderId: uuid("sender_id").notNull(),
  kind: text("kind").$type<CallSignalKind>().notNull(),
  /** Sealed: connection offers carry the callers' IP addresses. */
  payload: sealedJson("payload").notNull(),
  createdAt: createdAt(),
});

export const auditEvent = pgTable("audit_event", {
  id: id(),
  actorType: text("actor_type")
    .$type<"doctor" | "patient" | "admin" | "system">()
    .notNull(),
  actorId: text("actor_id"),
  action: text("action").notNull(),
  subjectType: text("subject_type"),
  subjectId: text("subject_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  prevHash: text("prev_hash"),
  hash: text("hash").notNull(),
  seq: bigserial("seq", { mode: "number" }),
  createdAt: createdAt(),
});

export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").notNull(),
    windowStart: at("window_start").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [
    uniqueIndex("rate_limit_key_window_unique").on(table.key, table.windowStart),
  ],
);
