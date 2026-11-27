import {
  bigint,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { SlotAnswer, SlotKey } from "@/packages/clinical-protocol";
import type { ReportQuality } from "@/packages/report";

export const clinic = pgTable("clinic", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone"),
  retentionAudioDays: integer("retention_audio_days").notNull().default(7),
  retentionTranscriptDays: integer("retention_transcript_days").notNull().default(30),
  retentionReportDays: integer("retention_report_days").notNull().default(90),
  pashtoVoiceEnabled: boolean("pashto_voice_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const doctor = pgTable(
  "doctor",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinic.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    // Shown in the patient directory (Phase 2); null = name listed alone.
    speciality: text("speciality"),
    role: text("role").notNull().default("doctor"),
    active: boolean("active").notNull().default(true),
    // First-run dashboard tour: null means not seen yet (migration 0004).
    tourCompletedAt: timestamp("tour_completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("doctor_email_unique").on(table.email)],
);

export const doctorSession = pgTable(
  "doctor_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctor.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("doctor_session_token_unique").on(table.tokenHash),
    index("doctor_session_doctor_idx").on(table.doctorId),
  ],
);

export const patientAccount = pgTable(
  "patient_account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Stored normalised (trim + lowercase); the unique index enforces it.
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("patient_account_email_unique").on(table.email)],
);

export const patientSession = pgTable(
  "patient_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => patientAccount.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("patient_session_token_unique").on(table.tokenHash),
    index("patient_session_account_idx").on(table.accountId),
  ],
);

export const verificationCode = pgTable(
  "verification_code",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => patientAccount.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("verification_code_account_idx").on(table.accountId)],
);

export const patient = pgTable("patient", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id")
    .notNull()
    .references(() => clinic.id, { onDelete: "cascade" }),
  // Login identity (ADR-0008). Nullable: signup creates no patient row, and a
  // clinic-created row stays unlinked until an account claims it. Not unique —
  // one account may own patient rows at several clinics.
  accountId: uuid("account_id").references(() => patientAccount.id, { onDelete: "set null" }),
  firstName: text("first_name").notNull(),
  phoneCipher: text("phone_cipher"),
  sex: text("sex"),
  birthYear: integer("birth_year"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointment = pgTable(
  "appointment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinic.id, { onDelete: "cascade" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctor.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patient.id, { onDelete: "cascade" }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("scheduled"),
    // The clinic's external meeting room (never hosted here); the patient
    // only sees it once the appointment is paid.
    meetingUrl: text("meeting_url"),
    // The doctor's go-ahead: null until they open the meeting to the patient.
    meetingOpenedAt: timestamp("meeting_opened_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("appointment_clinic_time_idx").on(table.clinicId, table.scheduledFor)],
);

export const payment = pgTable(
  "payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    appointmentId: uuid("appointment_id")
      .notNull()
      .references(() => appointment.id, { onDelete: "cascade" }),
    // Minor units (paisa): money is never stored as a float.
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    currency: text("currency").notNull(),
    status: text("status").notNull().default("pending"),
    provider: text("provider").notNull(),
    providerReference: text("provider_reference").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("payment_appointment_unique").on(table.appointmentId),
    uniqueIndex("payment_provider_reference_unique").on(table.providerReference),
  ],
);

export const interviewSession = pgTable(
  "interview_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    appointmentId: uuid("appointment_id")
      .notNull()
      .references(() => appointment.id, { onDelete: "cascade" }),
    templateId: text("template_id").notNull(),
    locale: text("locale").notNull().default("en"),
    status: text("status").notNull().default("invited"),
    currentQuestionId: text("current_question_id"),
    redFlagRuleId: text("red_flag_rule_id"),
    askedQuestionIds: jsonb("asked_question_ids").$type<string[]>().notNull().default([]),
    attempts: jsonb("attempts").$type<Record<string, number>>().notNull().default({}),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("interview_session_appointment_unique").on(table.appointmentId)],
);

export const consentRecord = pgTable(
  "consent_record",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    interviewSessionId: uuid("interview_session_id")
      .notNull()
      .references(() => interviewSession.id, { onDelete: "cascade" }),
    consentVersion: text("consent_version").notNull(),
    locale: text("locale").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    ipHash: text("ip_hash"),
    userAgentHash: text("user_agent_hash"),
  },
  (table) => [uniqueIndex("consent_record_session_unique").on(table.interviewSessionId)],
);

export const invitation = pgTable(
  "invitation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    interviewSessionId: uuid("interview_session_id")
      .notNull()
      .references(() => interviewSession.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("invitation_token_unique").on(table.tokenHash)],
);

export const utterance = pgTable(
  "utterance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    interviewSessionId: uuid("interview_session_id")
      .notNull()
      .references(() => interviewSession.id, { onDelete: "cascade" }),
    // NOT NULL is the consent gate: no patient turn can exist without consent.
    consentRecordId: uuid("consent_record_id")
      .notNull()
      .references(() => consentRecord.id, { onDelete: "restrict" }),
    seq: integer("seq").notNull(),
    role: text("role").notNull().default("patient"),
    text: text("text").notNull(),
    locale: text("locale").notNull(),
    audioKey: text("audio_key"),
    audioExpiresAt: timestamp("audio_expires_at", { withTimezone: true }),
    questionId: text("question_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("utterance_session_seq_unique").on(table.interviewSessionId, table.seq),
    index("utterance_session_idx").on(table.interviewSessionId),
  ],
);

export const slotValue = pgTable(
  "slot_value",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    interviewSessionId: uuid("interview_session_id")
      .notNull()
      .references(() => interviewSession.id, { onDelete: "cascade" }),
    slotKey: text("slot_key").notNull(),
    value: jsonb("value").$type<SlotAnswer["value"]>(),
    status: text("status").notNull().default("provided"),
    sourceUtteranceId: uuid("source_utterance_id").references(() => utterance.id, {
      onDelete: "set null",
    }),
    confidence: numeric("confidence"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("slot_value_session_slot_unique").on(table.interviewSessionId, table.slotKey),
  ],
);

export const redFlagEvent = pgTable("red_flag_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  interviewSessionId: uuid("interview_session_id")
    .notNull()
    .references(() => interviewSession.id, { onDelete: "cascade" }),
  ruleId: text("rule_id").notNull(),
  severity: text("severity").notNull(),
  triggeredByUtteranceId: uuid("triggered_by_utterance_id").references(() => utterance.id, {
    onDelete: "set null",
  }),
  matchedText: text("matched_text"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const report = pgTable(
  "report",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    interviewSessionId: uuid("interview_session_id")
      .notNull()
      .references(() => interviewSession.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("ready"),
    quality: jsonb("quality").$type<ReportQuality>().notNull(),
    bankVersion: text("bank_version").notNull(),
    assembledAt: timestamp("assembled_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedByDoctorId: uuid("reviewed_by_doctor_id").references(() => doctor.id, {
      onDelete: "set null",
    }),
  },
  (table) => [uniqueIndex("report_session_unique").on(table.interviewSessionId)],
);

export const reportItem = pgTable(
  "report_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .notNull()
      .references(() => report.id, { onDelete: "cascade" }),
    slotKey: text("slot_key").$type<SlotKey>().notNull(),
    section: text("section").notNull(),
    label: text("label").notNull(),
    value: text("value").notNull(),
    status: text("status").notNull(),
    verified: boolean("verified").notNull().default(false),
    sourceUtteranceId: uuid("source_utterance_id").references(() => utterance.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull().default(0),
  },
  (table) => [index("report_item_report_idx").on(table.reportId)],
);

export const reportRevision = pgTable("report_revision", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportItemId: uuid("report_item_id")
    .notNull()
    .references(() => reportItem.id, { onDelete: "cascade" }),
  doctorId: uuid("doctor_id")
    .notNull()
    .references(() => doctor.id, { onDelete: "restrict" }),
  previousValue: text("previous_value"),
  newValue: text("new_value").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditEvent = pgTable(
  "audit_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id").references(() => clinic.id, { onDelete: "set null" }),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    subjectType: text("subject_type"),
    subjectId: text("subject_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    prevHash: text("prev_hash"),
    hash: text("hash").notNull(),
    seq: bigserial("seq", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_event_created_idx").on(table.createdAt),
    uniqueIndex("audit_event_seq_unique").on(table.seq),
  ],
);

export const retentionRun = pgTable("retention_run", {
  id: uuid("id").primaryKey().defaultRandom(),
  ranAt: timestamp("ran_at", { withTimezone: true }).notNull().defaultNow(),
  audioDeleted: integer("audio_deleted").notNull().default(0),
  transcriptsDeleted: integer("transcripts_deleted").notNull().default(0),
  reportsDeleted: integer("reports_deleted").notNull().default(0),
});

export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [uniqueIndex("rate_limit_key_window_unique").on(table.key, table.windowStart)],
);
