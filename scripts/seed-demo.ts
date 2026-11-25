import "dotenv/config";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { applyMigrations } from "../src/db/migrate";
import {
  CONSENT_VERSION,
  createToken,
  hashPassword,
  hashToken,
  invitationExpiry,
} from "../src/packages/tenancy";
import {
  applyTurn,
  initialState,
  nextQuestion,
  type EngineState,
} from "../src/packages/interview-engine";
import { assembleReport } from "../src/packages/report";
import { FakeLlmProvider } from "../src/packages/llm";
import {
  evaluateRedFlags,
  getSlot,
  getTemplate,
  type Locale,
} from "../src/packages/clinical-protocol";
import { encryptString } from "../src/lib/crypto";

/**
 * ADDITIVE demo data: more doctors, patients and appointments in every state,
 * with believable interviews and reports built through the real engine.
 *
 * Unlike seed.ts this never truncates anything, so it is safe on a server that
 * holds the audit log. It skips itself when the demo doctors already exist.
 *
 *   npx tsx scripts/seed-demo.ts            # uses DATABASE_URL
 */

const PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";
const HOUR = 60 * 60 * 1000;

type Say = Record<string, string>;

interface DemoDoctor {
  email: string;
  name: string;
  speciality: string;
}

const DOCTORS: DemoDoctor[] = [
  { email: "dr.hira@bashir.clinic", name: "Dr. Hira Anwar", speciality: "Paediatrics" },
  {
    email: "dr.zain@bashir.clinic",
    name: "Dr. Zain Abbasi",
    speciality: "Internal medicine",
  },
  {
    email: "dr.maryam@bashir.clinic",
    name: "Dr. Maryam Tariq",
    speciality: "Psychiatry",
  },
  {
    email: "dr.farah@bashir.clinic",
    name: "Dr. Farah Qureshi",
    speciality: "Dermatology",
  },
];

interface DemoPatient {
  name: string;
  sex: "male" | "female";
  birthYear: number;
  phone: string;
}

const PATIENTS: DemoPatient[] = [
  { name: "Ayesha", sex: "female", birthYear: 1989, phone: "+92 300 2210001" },
  { name: "Hamza", sex: "male", birthYear: 1995, phone: "+92 301 2210002" },
  { name: "Usman", sex: "male", birthYear: 1982, phone: "+92 302 2210003" },
  { name: "Noor", sex: "female", birthYear: 2001, phone: "+92 303 2210004" },
  { name: "Zainab", sex: "female", birthYear: 1992, phone: "+92 304 2210005" },
  { name: "Ali", sex: "male", birthYear: 1999, phone: "+92 305 2210006" },
  { name: "Hira", sex: "female", birthYear: 1986, phone: "+92 306 2210007" },
  { name: "Saad", sex: "male", birthYear: 1974, phone: "+92 307 2210008" },
  { name: "Danish", sex: "male", birthYear: 1990, phone: "+92 308 2210009" },
  { name: "Maham", sex: "female", birthYear: 1997, phone: "+92 309 2210010" },
  { name: "Rida", sex: "female", birthYear: 2003, phone: "+92 310 2210011" },
  { name: "Tariq", sex: "male", birthYear: 1969, phone: "+92 311 2210012" },
  { name: "Iqra", sex: "female", birthYear: 1994, phone: "+92 312 2210013" },
  { name: "Zayan", sex: "male", birthYear: 2018, phone: "+92 313 2210014" },
  { name: "Mahnoor", sex: "female", birthYear: 2020, phone: "+92 314 2210015" },
];

type Kind = "reviewed" | "ready" | "escalated" | "abandoned" | "in_progress" | "invited";

interface Scenario {
  patient: string;
  doctor: string; // doctor e-mail
  template: "general" | "mental_health" | "follow_up";
  locale: Locale;
  kind: Kind;
  /** Hours from now: negative = in the past. */
  at: number;
  /** question id -> what the patient said (a choice value or free text). */
  say: Say;
  /** For in_progress / abandoned: how many questions were answered. */
  answered?: number;
}

const SCENARIOS: Scenario[] = [
  {
    patient: "Ayesha",
    doctor: "admin@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "reviewed",
    at: -30,
    say: {
      "general.chief_complaint":
        "A throbbing headache on the right side that comes with light sensitivity",
      "general.onset": "It started about a week ago",
      "general.duration": "Seven days, on and off",
      "general.course": "comes_and_goes",
      "general.has_pain": "yes",
      "general.pain_location": "Right side of my head and behind the right eye",
      "general.severity": "6",
      "general.associated_symptoms": "Nausea and I cannot look at bright screens",
      "general.current_medicines": "Paracetamol when it gets bad",
      "general.allergies": "No known allergies",
      "general.past_conditions": "None",
      "general.prior_consultation": "no",
      "general.additional_information": "It is worse when I skip meals",
    },
  },
  {
    patient: "Hamza",
    doctor: "dr.bashir@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "ready",
    at: -52,
    say: {
      "general.chief_complaint": "Burning pain in my stomach after eating",
      "general.onset": "About two weeks ago",
      "general.duration": "Two weeks",
      "general.course": "worse",
      "general.has_pain": "yes",
      "general.pain_location": "Upper middle part of my stomach",
      "general.severity": "5",
      "general.associated_symptoms": "Bloating and sour taste in the morning",
      "general.current_medicines": "None at the moment",
      "general.allergies": "No",
      "general.past_conditions": "None",
      "general.prior_consultation": "no",
    },
  },
  {
    patient: "Usman",
    doctor: "dr.zain@bashir.clinic",
    template: "general",
    locale: "roman_ur",
    kind: "reviewed",
    at: -100,
    say: {
      "general.chief_complaint": "Seene mein jalan aur khatti dakarein aati hain",
      "general.onset": "Ek mahine se",
      "general.duration": "Taqreeban ek mahina",
      "general.course": "same",
      "general.has_pain": "yes",
      "general.pain_location": "Seene ke beech mein",
      "general.severity": "4",
      "general.associated_symptoms": "Raat ko lait'ne par zyada hoti hai",
      "general.current_medicines": "Koi dawai nahi le raha",
      "general.allergies": "Nahi",
      "general.past_conditions": "Blood pressure ka masla hai",
      "general.prior_consultation": "no",
      "general.additional_information": "Chai bohat peeta hoon",
    },
  },
  {
    patient: "Noor",
    doctor: "dr.maryam@bashir.clinic",
    template: "mental_health",
    locale: "en",
    kind: "ready",
    at: -28,
    say: {
      "mental.main_concern":
        "I have been feeling anxious and I cannot switch my thoughts off",
      "mental.duration": "About two months",
      "mental.sleep_hours": "Four or five hours",
      "mental.sleep_onset": "More than an hour to fall asleep",
      "mental.daytime_effect": "I find it hard to focus at university",
      "mental.mood": "Low and irritable most days",
      "mental.anxiety": "yes",
      "mental.appetite": "Smaller than usual",
      "mental.current_medicines": "None",
      "mental.prior_treatment": "No",
      "mental.safety_thoughts": "no",
      "mental.additional_information": "Exams are coming and it feels worse",
    },
  },
  {
    patient: "Zainab",
    doctor: "dr.maryam@bashir.clinic",
    template: "mental_health",
    locale: "roman_ur",
    kind: "reviewed",
    at: -120,
    say: {
      "mental.main_concern": "Bohat udaasi rehti hai aur kisi kaam ka dil nahi karta",
      "mental.duration": "Teen mahine se",
      "mental.sleep_hours": "Das gantay lekin thakan rehti hai",
      "mental.sleep_onset": "Jaldi so jati hoon",
      "mental.daytime_effect": "Ghar ke kaam mushkil lagte hain",
      "mental.mood": "Udaas aur chup chup",
      "mental.anxiety": "no",
      "mental.appetite": "Kam khati hoon",
      "mental.current_medicines": "Koi nahi",
      "mental.prior_treatment": "Pehle counselling li thi",
      "mental.safety_thoughts": "no",
    },
  },
  {
    patient: "Ali",
    doctor: "dr.farah@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "ready",
    at: -10,
    say: {
      "general.chief_complaint": "An itchy red rash on both forearms",
      "general.onset": "Five days ago after using a new soap",
      "general.duration": "Five days",
      "general.course": "worse",
      "general.has_pain": "no",
      "general.severity": "3",
      "general.associated_symptoms": "Skin feels dry and slightly swollen",
      "general.current_medicines": "A moisturiser",
      "general.allergies": "Dust allergy since childhood",
      "general.past_conditions": "Eczema as a child",
      "general.prior_consultation": "no",
    },
  },
  {
    patient: "Hira",
    doctor: "admin@bashir.clinic",
    template: "follow_up",
    locale: "en",
    kind: "reviewed",
    at: -150,
    say: {
      "followup.change_since_last_visit":
        "The cough is much better but I still wake up once at night",
      "followup.adherence": "Yes, I finished the full course",
      "followup.side_effects": "A little stomach upset in the first days",
      "followup.new_symptoms": "No new symptoms",
      "followup.questions_for_doctor": "Is it safe to start exercising again?",
    },
  },
  {
    patient: "Saad",
    doctor: "dr.bashir@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "escalated",
    at: -6,
    answered: 2,
    say: {
      "general.chief_complaint":
        "I have severe chest pain and it is spreading to my left arm",
    },
  },
  {
    patient: "Danish",
    doctor: "dr.zain@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "abandoned",
    at: -40,
    answered: 4,
    say: {
      "general.chief_complaint": "Lower back pain after lifting something heavy",
      "general.onset": "Three days ago",
      "general.duration": "Three days",
      "general.course": "same",
    },
  },
  {
    patient: "Maham",
    doctor: "admin@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "in_progress",
    at: -1,
    answered: 5,
    say: {
      "general.chief_complaint": "A sore throat and mild fever",
      "general.onset": "Yesterday morning",
      "general.duration": "Two days",
      "general.course": "worse",
      "general.has_pain": "yes",
    },
  },
  {
    patient: "Rida",
    doctor: "dr.farah@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "in_progress",
    at: 3,
    answered: 2,
    say: {
      "general.chief_complaint": "Acne that has become painful on my cheeks",
      "general.onset": "A few months ago",
    },
  },
  {
    patient: "Tariq",
    doctor: "dr.bashir@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "invited",
    at: 5,
    say: {},
  },
  {
    patient: "Iqra",
    doctor: "dr.zain@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "invited",
    at: 22,
    say: {},
  },
  {
    patient: "Zayan",
    doctor: "dr.hira@bashir.clinic",
    template: "general",
    locale: "en",
    kind: "invited",
    at: 20,
    say: {},
  },
  {
    patient: "Mahnoor",
    doctor: "dr.hira@bashir.clinic",
    template: "follow_up",
    locale: "en",
    kind: "invited",
    at: 44,
    say: {},
  },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const client = new Client({ connectionString });
  await client.connect();
  await applyMigrations(client);
  const db = drizzle(client, { schema });

  const [clinic] = await db.select().from(schema.clinic).limit(1);
  if (!clinic) throw new Error("No clinic yet: run the base seed first");

  const already = await db
    .select({ id: schema.doctor.id })
    .from(schema.doctor)
    .where(eq(schema.doctor.email, DOCTORS[0].email));
  if (already.length > 0) {
    console.log(
      "Demo data already present (found " + DOCTORS[0].email + "): nothing to do.",
    );
    await client.end();
    return;
  }

  const passwordHash = await hashPassword(PASSWORD);
  const now = Date.now();

  // Doctors: the new ones, plus the two seeded ones looked up by e-mail.
  const doctorByEmail = new Map<string, { id: string; name: string }>();
  for (const existing of await db.select().from(schema.doctor)) {
    doctorByEmail.set(existing.email, { id: existing.id, name: existing.displayName });
  }
  for (const doc of DOCTORS) {
    const [row] = await db
      .insert(schema.doctor)
      .values({
        clinicId: clinic.id,
        email: doc.email,
        passwordHash,
        displayName: doc.name,
        speciality: doc.speciality,
        role: "doctor",
      })
      .returning();
    doctorByEmail.set(doc.email, { id: row.id, name: row.displayName });
  }

  const patientByName = new Map<string, string>();
  for (const demo of PATIENTS) {
    const [row] = await db
      .insert(schema.patient)
      .values({
        clinicId: clinic.id,
        firstName: demo.name,
        phoneCipher: encryptString(demo.phone),
        sex: demo.sex,
        birthYear: demo.birthYear,
      })
      .returning();
    patientByName.set(demo.name, row.id);
  }

  const extractor = new FakeLlmProvider();
  let created = 0;

  for (const scenario of SCENARIOS) {
    const doctor = doctorByEmail.get(scenario.doctor);
    const patientId = patientByName.get(scenario.patient);
    if (!doctor || !patientId)
      throw new Error(`Unknown doctor/patient in ${scenario.patient}`);

    const when = new Date(now + scenario.at * HOUR);
    const past = scenario.at < 0 && scenario.kind !== "invited";
    const [appointment] = await db
      .insert(schema.appointment)
      .values({
        clinicId: clinic.id,
        doctorId: doctor.id,
        patientId,
        scheduledFor: when,
        status: past ? "completed" : "scheduled",
        createdAt: new Date(when.getTime() - 48 * HOUR),
      })
      .returning();

    const templateId = scenario.template;
    const sessionStatus =
      scenario.kind === "reviewed" || scenario.kind === "ready"
        ? "completed"
        : scenario.kind;

    const [session] = await db
      .insert(schema.interviewSession)
      .values({
        appointmentId: appointment.id,
        templateId,
        locale: scenario.locale,
        status: scenario.kind === "invited" ? "invited" : "in_progress",
        startedAt:
          scenario.kind === "invited" ? null : new Date(when.getTime() - 4 * HOUR),
      })
      .returning();

    if (scenario.kind === "invited") {
      await db.insert(schema.invitation).values({
        interviewSessionId: session.id,
        tokenHash: hashToken(createToken()),
        expiresAt: invitationExpiry(),
      });
      created += 1;
      continue;
    }

    const startedAt = new Date(when.getTime() - 4 * HOUR);
    const [consent] = await db
      .insert(schema.consentRecord)
      .values({
        interviewSessionId: session.id,
        consentVersion: CONSENT_VERSION,
        locale: scenario.locale,
        grantedAt: startedAt,
      })
      .returning();

    const template = getTemplate(templateId);
    if (!template) throw new Error(`No template ${templateId}`);

    let state: EngineState = initialState(templateId, scenario.locale);
    let seq = 0;
    const limit = scenario.answered ?? 99;
    let redFlagMatched: ReturnType<typeof evaluateRedFlags> = null;
    let redFlagUtteranceId: string | null = null;
    let redFlagText = "";

    while (nextQuestion(state) && seq < 40 && seq < limit) {
      const question = nextQuestion(state)!;
      const spoken = scenario.say[question.id];
      const choice = question.choices?.find((entry) => entry.value === spoken);
      const text = choice ? choice.label[scenario.locale] : spoken;
      const utteranceText =
        text ?? (scenario.locale === "en" ? "I am not sure" : "Nahi pata");

      seq += 1;
      const [row] = await db
        .insert(schema.utterance)
        .values({
          interviewSessionId: session.id,
          consentRecordId: consent.id,
          seq,
          role: "patient",
          text: utteranceText,
          locale: scenario.locale,
          questionId: question.id,
          createdAt: new Date(startedAt.getTime() + seq * 60 * 1000),
        })
        .returning({ id: schema.utterance.id });

      const extraction = text
        ? await extractor.extract({
            utterance: text,
            locale: scenario.locale,
            templateId,
            question: {
              id: question.id,
              slot: question.slot,
              kind:
                question.choices && question.choices.length > 0
                  ? "choice"
                  : (getSlot(question.slot)?.kind ?? "text"),
              text: question.text[scenario.locale],
              choices: question.choices?.map((entry) => ({
                value: entry.value,
                label: entry.label[scenario.locale],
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

      if (scenario.kind === "escalated") {
        const flag = evaluateRedFlags(
          utteranceText,
          scenario.locale,
          Object.values(state.answers),
        );
        if (flag) {
          redFlagMatched = flag;
          redFlagUtteranceId = row.id;
          redFlagText = utteranceText;
          break;
        }
      }
    }

    if (scenario.kind === "escalated" && !redFlagMatched) {
      throw new Error(
        `The escalated demo scenario for ${scenario.patient} did not trigger a red-flag rule`,
      );
    }

    for (const answer of Object.values(state.answers)) {
      await db
        .insert(schema.slotValue)
        .values({
          interviewSessionId: session.id,
          slotKey: answer.slot,
          value: answer.value,
          status: answer.status,
          sourceUtteranceId:
            answer.status === "provided" ? answer.sourceUtteranceId : null,
          confidence: "1",
        })
        .onConflictDoNothing();
    }

    if (scenario.kind === "in_progress") {
      const next = nextQuestion(state);
      await db
        .update(schema.interviewSession)
        .set({
          status: "in_progress",
          currentQuestionId: next?.id ?? null,
          askedQuestionIds: state.askedQuestionIds,
          attempts: state.attempts,
        })
        .where(eq(schema.interviewSession.id, session.id));
      created += 1;
      continue;
    }

    // completed / reviewed / escalated / abandoned all end with a report.
    const utterances = await db
      .select({
        id: schema.utterance.id,
        seq: schema.utterance.seq,
        text: schema.utterance.text,
      })
      .from(schema.utterance)
      .where(eq(schema.utterance.interviewSessionId, session.id))
      .orderBy(schema.utterance.seq);

    const draft = assembleReport({ state, locale: scenario.locale, utterances });
    const finishedAt = new Date(when.getTime() - 3 * HOUR);
    const reviewed = scenario.kind === "reviewed";

    const [report] = await db
      .insert(schema.report)
      .values({
        interviewSessionId: session.id,
        status: reviewed ? "reviewed" : "ready",
        quality: draft.quality,
        bankVersion: draft.bankVersion,
        assembledAt: finishedAt,
        reviewedAt: reviewed ? new Date(finishedAt.getTime() + 2 * HOUR) : null,
        reviewedByDoctorId: reviewed ? doctor.id : null,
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

    if (scenario.kind === "escalated" && redFlagMatched) {
      await db.insert(schema.redFlagEvent).values({
        interviewSessionId: session.id,
        ruleId: redFlagMatched.id,
        severity: redFlagMatched.severity,
        triggeredByUtteranceId: redFlagUtteranceId,
        matchedText: redFlagText.slice(0, 300),
      });
    }

    await db
      .update(schema.interviewSession)
      .set({
        status: sessionStatus,
        redFlagRuleId:
          scenario.kind === "escalated" ? (redFlagMatched?.id ?? null) : null,
        currentQuestionId: null,
        askedQuestionIds: state.askedQuestionIds,
        attempts: state.attempts,
        completedAt: finishedAt,
      })
      .where(eq(schema.interviewSession.id, session.id));
    created += 1;
  }

  console.log(
    `Added ${DOCTORS.length} doctors, ${PATIENTS.length} patients and ${created} appointments.`,
  );
  console.log(
    `New doctor logins use the demo password: ${DOCTORS.map((d) => d.email).join(", ")}`,
  );
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
