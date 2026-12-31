import { redirect } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import ApiForm from "@/components/ApiForm";
import DocumentUpload from "@/components/DocumentUpload";
import WholeRecord from "@/components/WholeRecord";
import { CITIES, SPECIALTIES, translator } from "@/i18n/app";
import { verificationReason } from "@/lib/server/admin";
import { activeConsent } from "@/lib/server/consent";
import { MAX_DOCUMENTS, getOwnDoctorProfile } from "@/lib/server/doctors";
import { getLocale } from "@/lib/server/locale";
import { getPatientProfile } from "@/lib/server/profile";
import { requirePage } from "@/lib/server/session";
import type { Locale } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function Profile() {
  const user = await requirePage("patient", "doctor", "admin", "/profile");
  if (user.role === "admin") redirect("/admin");
  if (user.role === "doctor") {
    return <DoctorProfile doctorId={user.id} doctorName={user.fullName} />;
  }
  return <PatientProfile patientId={user.id} locale={await getLocale()} />;
}

async function PatientProfile({
  patientId,
  locale,
}: {
  patientId: string;
  locale: Locale;
}) {
  const t = translator(locale);
  const [profile, consent] = await Promise.all([
    getPatientProfile(patientId),
    activeConsent(patientId),
  ]);

  return (
    <div className="wrap page medium">
      <h1>{t("navProfile")}</h1>
      <br />
      <ApiForm
        url="/api/profile"
        method="PUT"
        locale={locale}
        submitLabel={t("save")}
        savedLabel={t("saved")}
      >
        <label className="field">
          {t("fullName")}
          <input
            name="fullName"
            defaultValue={profile.fullName}
            autoComplete="name"
            required
          />
        </label>
        <div className="twocol form">
          <label className="field">
            {t("email")}
            <input name="email" type="email" defaultValue={profile.email ?? ""} />
          </label>
          <label className="field">
            {t("mobile")}
            <input name="mobile" type="tel" defaultValue={profile.mobile ?? ""} />
          </label>
          <label className="field">
            {t("dateOfBirth")}
            <input
              name="dateOfBirth"
              type="date"
              defaultValue={profile.dateOfBirth ?? ""}
            />
          </label>
          <label className="field">
            {t("gender")}
            <select name="gender" defaultValue={profile.gender ?? "undisclosed"}>
              <option value="female">{t("female")}</option>
              <option value="male">{t("male")}</option>
              <option value="other">{t("other")}</option>
              <option value="undisclosed">{t("preferNot")}</option>
            </select>
          </label>
        </div>
        <label className="field">
          {t("knownConditions")}
          <textarea
            name="knownConditions"
            dir="auto"
            defaultValue={profile.knownConditions ?? ""}
          />
        </label>
      </ApiForm>
      <WholeRecord locale={locale} />
      <div className="panel stack">
        <h2>{t("consentTitle")}</h2>
        <p>{consent ? t("consentGiven") : t("consentNotGiven")}</p>
        <p className="small muted">{t("consentLabel")}</p>
        {consent ? (
          <div className="tools">
            <ActionButton
              url="/api/consent"
              method="DELETE"
              locale={locale}
              ask={t("withdrawConsent")}
              className="btn danger"
            >
              {t("withdrawConsent")}
            </ActionButton>
          </div>
        ) : (
          <div className="tools">
            <ActionButton
              url="/api/consent"
              body={{ text: t("consentLabel") }}
              locale={locale}
            >
              {t("giveConsent")}
            </ActionButton>
          </div>
        )}
      </div>
      <details className="panel">
        <summary>{t("removeAccount")}</summary>
        <p className="warn">{t("removeAccountBody")}</p>
        <br />
        <ApiForm
          url="/api/profile"
          method="DELETE"
          locale={locale}
          submitLabel={t("removeAccount")}
          savedLabel={t("accountRemoved")}
          doneHref="/signin?removed=1"
          submitClass="btn danger"
          className="stack"
        >
          <label className="field">
            {t("password")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
        </ApiForm>
      </details>
    </div>
  );
}

async function DoctorProfile({
  doctorId,
  doctorName,
}: {
  doctorId: string;
  doctorName: string;
}) {
  const profile = await getOwnDoctorProfile(doctorId);
  const approved = profile.status === "approved";
  const locked = approved || profile.status === "suspended";
  const reason = await verificationReason(doctorId);

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>My profile</h1>
      <p>
        <span className={approved ? "tag" : "tag pending"}>
          Verification: {profile.status}
        </span>
      </p>
      {reason && (
        <p className="warn" dir="auto">
          Reason: {reason}
        </p>
      )}
      {profile.status === "rejected" && (
        <p>
          {profile.documents.length < MAX_DOCUMENTS
            ? "Correct your details or upload a new document below. Either one sends your application back for review."
            : "You have reached the document limit. Correct your details and press Save to send your application back for review, or contact the administrator."}
        </p>
      )}
      <br />
      <ApiForm url="/api/doctor/profile" submitLabel="Save" savedLabel="Saved.">
        <div className="twocol form">
          <label className="field">
            Name
            <input
              name="fullName"
              defaultValue={doctorName}
              autoComplete="name"
              disabled={locked}
              required
            />
          </label>
          <label className="field">
            Registration number
            <input
              name="registrationNumber"
              defaultValue={profile.registrationNumber}
              disabled={locked}
              required
            />
          </label>
          <label className="field">
            Specialty
            <select name="specialty" defaultValue={profile.specialty} disabled={locked}>
              {SPECIALTIES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.value}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            City
            <input name="city" list="cities" defaultValue={profile.city} required />
            <datalist id="cities">
              {CITIES.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </label>
          <label className="field">
            Qualifications
            <input
              name="qualifications"
              defaultValue={profile.qualifications}
              disabled={locked}
              required
            />
          </label>
          <label className="field">
            Languages spoken
            <input name="languages" defaultValue={profile.languages} required />
          </label>
          <label className="field">
            Years of experience
            <input
              name="yearsExperience"
              type="number"
              min={0}
              max={70}
              defaultValue={profile.yearsExperience}
              required
            />
          </label>
          <label className="field">
            Gender
            <select name="gender" defaultValue={profile.gender}>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
              <option value="undisclosed">Prefer not to say</option>
            </select>
          </label>
        </div>
        {locked && (
          <p className="small muted">
            Name, registration number, specialty and qualifications are verified and
            locked.
          </p>
        )}
      </ApiForm>
      <div className="panel stack">
        <h2>Verification documents</h2>
        {profile.documents.length === 0 ? (
          <p className="warn">
            No document yet. An administrator cannot verify you without one.
          </p>
        ) : (
          <ul>
            {profile.documents.map((document) => (
              <li key={document.id}>
                {document.filename} ({Math.ceil(document.sizeBytes / 1024)} KB)
              </li>
            ))}
          </ul>
        )}
        <DocumentUpload />
      </div>
    </div>
  );
}
