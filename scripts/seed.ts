import "dotenv/config";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, inArray } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { applyMigrations } from "../src/db/migrate";
import {
  CONSENT_VERSION,
  createToken,
  hashPassword,
  hashToken,
  invitationExpiry,
} from "../src/packages/tenancy";
import { applyTurn, initialState, nextQuestion, progress } from "../src/packages/interview-engine";
import { assembleReport } from "../src/packages/report";
import { FakeLlmProvider } from "../src/packages/llm";
import { getSlot } from "../src/packages/clinical-protocol";
import { encryptString } from "../src/lib/crypto";

const PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const client = new Client({ connectionString });
  await client.connect();
  await applyMigrations(client);

  const db = drizzle(client, { schema });

  // SEED_KEEP_AUDIT=1 is the only mode that is safe on a server: it keeps the
  // append-only, hash-chained audit log and the clinic row (audit_event has a
  // foreign key to clinic, so TRUNCATE ... CASCADE on clinic would wipe the log,
  // and deleting the clinic would blank clinic_id on audit rows). Everything else
  // is cleared and reloaded. SEED_KEEP_ACCOUNTS=a@x.com,b@y.com keeps those patient
  // logins (password hash included) across the reset. Without SEED_KEEP_AUDIT the
  // seed truncates every table, audit log included: local/CI only.
  const keepAudit = process.env.SEED_KEEP_AUDIT === "1";
  const keepEmails = (process.env.SEED_KEEP_ACCOUNTS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  let keptAccounts: Array<typeof schema.patientAccount.$inferSelect> = [];

  if (keepAudit) {
    if (keepEmails.length > 0) {
      keptAccounts = await db
        .select()
        .from(schema.patientAccount)
        .where(inArray(schema.patientAccount.email, keepEmails));
    }
    // Deleting patient and doctor cascades to appointments, interviews, answers,
    // reports and payments; accounts cascade to their sessions and codes.
    await client.query(`
      delete from patient;
      delete from doctor;
      delete from patient_account;
      delete from rate_limit;
      delete from retention_run;
    `);
  } else {
    await client.query(`
      truncate rate_limit, retention_run, audit_event, report_revision, report_item, report,
        red_flag_event, slot_value, utterance, invitation, consent_record, interview_session,
        appointment, verification_code, patient_session, patient_account, patient, doctor_session,
        doctor, clinic restart identity cascade
    `);
  }

  const existingClinic = keepAudit ? (await db.select().from(schema.clinic).limit(1))[0] : undefined;
  const clinic =
    existingClinic ??
    (await db.insert(schema.clinic).values({ name: "Bashir Clinic, Karachi", phone: "021 111 222 333" }).returning())[0];

  const passwordHash = await hashPassword(PASSWORD);

  const [admin, drBashir] = await db
    .insert(schema.doctor)
    .values([
      {
        clinicId: clinic.id,
        email: "admin@bashir.clinic",
        passwordHash,
        displayName: "Dr. Sara Malik",
        speciality: "General practice",
        role: "admin",
      },
      {
        clinicId: clinic.id,
        email: "dr.bashir@bashir.clinic",
        passwordHash,
        displayName: "Dr. Omar Siddiqui",
        speciality: "General practice",
        role: "doctor",
      },
    ])
    .returning();

  void admin;

  // A verified patient account for sign-in e2e (ADR-0008): signup itself is
  // covered separately, so the e2e login path never needs an OTP round-trip.
  const [patientAccount] = await db
    .insert(schema.patientAccount)
    .values({
      email: "patient@bashir.clinic",
      displayName: "Ahmed Raza",
      passwordHash,
      emailVerifiedAt: new Date(),
    })
    .returning();

  const [ahmed, sana, bilal] = await db
    .insert(schema.patient)
    .values([
      {
        clinicId: clinic.id,
        // Linked to the seeded account: one row may belong to a login identity.
        accountId: patientAccount.id,
        firstName: "Ahmed",
        phoneCipher: encryptString("+92 300 1234567"),
        sex: "male",
        birthYear: 1991,
      },
      {
        clinicId: clinic.id,
        firstName: "Sana",
        phoneCipher: encryptString("+92 321 7654321"),
        sex: "female",
        birthYear: 1996,
      },
      {
        clinicId: clinic.id,
        firstName: "Bilal",
        phoneCipher: encryptString("+92 333 1112223"),
        sex: "male",
        birthYear: 1984,
      },
    ])
    .returning();

  const now = Date.now();
  const [upcoming, later, past] = await db
    .insert(schema.appointment)
    .values([
      {
        clinicId: clinic.id,
        doctorId: drBashir.id,
        patientId: ahmed.id,
        scheduledFor: new Date(now + 2 * 60 * 60 * 1000),
      },
      {
        clinicId: clinic.id,
        doctorId: drBashir.id,
        patientId: sana.id,
        scheduledFor: new Date(now + 26 * 60 * 60 * 1000),
      },
      {
        clinicId: clinic.id,
        doctorId: drBashir.id,
        patientId: bilal.id,
        scheduledFor: new Date(now - 20 * 60 * 60 * 1000),
        status: "completed",
      },
    ])
    .returning();

  // --- Open interview with a live invitation -------------------------------
  const [openSession] = await db
    .insert(schema.interviewSession)
    .values({
      appointmentId: upcoming.id,
      templateId: "mental_health",
      locale: "roman_ur",
      status: "invited",
    })
    .returning();

  const openToken = createToken();
  await db.insert(schema.invitation).values({
    interviewSessionId: openSession.id,
    tokenHash: hashToken(openToken),
    expiresAt: invitationExpiry(),
  });

  await db.insert(schema.interviewSession).values({
    appointmentId: later.id,
    templateId: "general",
    locale: "en",
    status: "invited",
  });

  // --- Completed interview with an assembled report ------------------------
  const [doneSession] = await db
    .insert(schema.interviewSession)
    .values({
      appointmentId: past.id,
      templateId: "general",
      locale: "roman_ur",
      status: "in_progress",
      startedAt: new Date(now - 23 * 60 * 60 * 1000),
    })
    .returning();

  const [consent] = await db
    .insert(schema.consentRecord)
    .values({
      interviewSessionId: doneSession.id,
      consentVersion: CONSENT_VERSION,
      locale: "roman_ur",
      grantedAt: new Date(now - 23 * 60 * 60 * 1000),
    })
    .returning();

  const answers: Array<{ question: string; text: string }> = [
    { question: "general.chief_complaint", text: "Sar dard hai aur chakkar bhi aate hain" },
    { question: "general.onset", text: "Teen din pehle shuru hua" },
    { question: "general.duration", text: "Teen din se" },
    { question: "general.course", text: "Zyada kharab ho raha hai" },
    { question: "general.has_pain", text: "Haan" },
    { question: "general.pain_location", text: "Sar ke agle hisse mein" },
    { question: "general.severity", text: "7" },
    { question: "general.associated_symptoms", text: "Chakkar aur ulti" },
    { question: "general.current_medicines", text: "Panadol din mein do dafa" },
    { question: "general.allergies", text: "Nahi" },
    { question: "general.past_conditions", text: "Koi nahi" },
    { question: "general.prior_consultation", text: "Nahi, pehli dafa hai" },
    { question: "general.additional_information", text: "Raat ko neend theek nahi aati" },
  ];

  const extractor = new FakeLlmProvider();
  let state = initialState("general", "roman_ur");
  const answerByQuestion = new Map(answers.map((entry) => [entry.question, entry.text]));
  let seq = 0;

  // Drive the seed from the engine's own question order; unanswered questions
  // are skipped explicitly, exactly as a patient can do.
  while (nextQuestion(state) && seq < 40) {
    const question = nextQuestion(state)!;
    const text = answerByQuestion.get(question.id);
    const utteranceText = text ?? "Nahi pata";

    seq += 1;
    const [row] = await db
      .insert(schema.utterance)
      .values({
        interviewSessionId: doneSession.id,
        consentRecordId: consent.id,
        seq,
        role: "patient",
        text: utteranceText,
        locale: "roman_ur",
        questionId: question.id,
      })
      .returning({ id: schema.utterance.id });

    const extraction = text
      ? await extractor.extract({
          utterance: text,
          locale: "roman_ur",
          templateId: "general",
          question: {
            id: question.id,
            slot: question.slot,
            kind: getSlot(question.slot)?.kind ?? "text",
            text: question.text.roman_ur,
            choices: question.choices?.map((choice) => ({
              value: choice.value,
              label: choice.label.roman_ur,
            })),
          },
          allowedSlots: [],
          alreadyProvided: [],
        })
      : { intent: "skip" as const, updates: [] };

    state = applyTurn(state, {
      questionId: question.id,
      utteranceId: row.id,
      utteranceText,
      extraction,
    });
  }

  for (const answer of Object.values(state.answers)) {
    await db
      .insert(schema.slotValue)
      .values({
        interviewSessionId: doneSession.id,
        slotKey: answer.slot,
        value: answer.value,
        status: answer.status,
        sourceUtteranceId: answer.status === "provided" ? answer.sourceUtteranceId : null,
        confidence: "1",
      })
      .onConflictDoNothing();
  }

  const utterances = await db
    .select({ id: schema.utterance.id, seq: schema.utterance.seq, text: schema.utterance.text })
    .from(schema.utterance)
    .where(eq(schema.utterance.interviewSessionId, doneSession.id))
    .orderBy(schema.utterance.seq);

  const draft = assembleReport({
    state,
    locale: "roman_ur",
    utterances,
  });

  const [report] = await db
    .insert(schema.report)
    .values({
      interviewSessionId: doneSession.id,
      status: "ready",
      quality: draft.quality,
      bankVersion: draft.bankVersion,
      assembledAt: new Date(now - 22 * 60 * 60 * 1000),
    })
    .returning();

  let position = 0;
  for (const section of draft.sections) {
    for (const item of section.items) {
      await db.insert(schema.reportItem).values({
        reportId: report.id,
        slotKey: item.slot as never,
        section: section.section,
        label: item.label,
        value: item.value,
        status: item.status,
        verified: item.verified,
        sourceUtteranceId: item.sourceUtteranceId,
        position,
      });
      position += 1;
    }
  }

  await db
    .update(schema.interviewSession)
    .set({
      status: "completed",
      currentQuestionId: null,
      askedQuestionIds: state.askedQuestionIds,
      attempts: state.attempts,
      completedAt: new Date(now - 22 * 60 * 60 * 1000),
    })
    .where(eq(schema.interviewSession.id, doneSession.id));

  for (const account of keptAccounts) {
    await db
      .insert(schema.patientAccount)
      .values({
        email: account.email,
        displayName: account.displayName,
        passwordHash: account.passwordHash,
        emailVerifiedAt: account.emailVerifiedAt,
        createdAt: account.createdAt,
      })
      .onConflictDoNothing();
  }

  const origin = process.env.APP_ORIGIN ?? "http://127.0.0.1:3000";

  console.log("\nHealthflow pilot seed");
  console.log("---------------------");
  console.log(`Clinic:   ${clinic.name}`);
  if (keepAudit) {
    console.log(`Mode:     KEEP_AUDIT (audit log kept; ${keptAccounts.length} patient login(s) kept)`);
  }
  console.log(`Admin:    admin@bashir.clinic / ${PASSWORD}`);
  console.log(`Doctor:   dr.bashir@bashir.clinic / ${PASSWORD}`);
  console.log(`Patient:  patient@bashir.clinic / ${PASSWORD} (verified)`);
  console.log(`Report:   ${origin}/clinic/reports/${report.id}`);
  console.log(`Live invitation (Ahmed, mental health, Roman Urdu):`);
  console.log(`          ${origin}/i/${openToken}`);
  console.log(
    `Completed interview coverage: ${progress(state).answered}/${progress(state).total} questions`,
  );
  console.log(`Report quality: ${draft.quality.verified} verified, ${draft.quality.unverified} unverified, ${draft.quality.notProvided} not provided\n`);

  await client.end();
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
