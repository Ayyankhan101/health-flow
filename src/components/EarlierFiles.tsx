"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { errorText, translator } from "@/i18n/app";
import { MAX_FILES } from "@/lib/file-limits";
import type { PatientFile } from "@/lib/server/files";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import { download, readyToSend } from "./earlier-file";
import HowKept from "./HowKept";
import Icon from "./Icon";
import Modal from "./Modal";
import { send } from "./request";
import { useConsent } from "./useConsent";

/** Keeps a file's name in one piece inside a sentence that runs the other way. */
const isolated = (name: string) => `\u2068${name}\u2069`;

/** Refusals that are about one file. After any other, the next one would fail as well. */
const ABOUT_ONE_FILE = ["invalid_document", "document_too_large"];

/**
 * Adds files to the patient's record, one after the other. `count` is how many there were
 * when the page was loaded. Kept by the page, so that what was added stays known when the
 * box is taken off the screen and comes back. Files that were chosen go on being sent when
 * the person moves to another page of the app, but not when they close it. `onChanged` runs
 * once after files were added, and after one was removed.
 */
export function useEarlierFiles(
  locale: Locale,
  count: number,
  consent: Pick<ReturnType<typeof useConsent>, "ensure" | "refused">,
  onChanged?: () => void,
) {
  // Only the first one: a page that is loaded again counts what was added here as well.
  const [before] = useState(count);
  const [added, setAdded] = useState<PatientFile[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  /** The name of the file on its way, or empty. */
  const [adding, setAdding] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  async function addOne(file: File): Promise<string | null> {
    const ready = await readyToSend(file);
    if (!ready.ok) return ready.code;
    const result = await send<PatientFile>("/api/files", ready.data);
    if (!result.ok) return result.code;
    const { uploadedAt, ...saved } = result.data;
    setAdded((list) => [{ ...saved, uploadedAt: new Date(uploadedAt) }, ...list]);
    return null;
  }

  async function add(chosen: File[]) {
    if (chosen.length === 0) return;
    setProblems([]);
    setAdding(chosen[0]!.name);
    if (!(await consent.ensure())) return setAdding("");
    let changed = false;
    for (const file of chosen) {
      setAdding(file.name);
      const code = await addOne(file);
      if (!code) {
        changed = true;
        continue;
      }
      consent.refused(code);
      setProblems((list) => [
        ...list,
        `${isolated(file.name)}: ${errorText(locale, code)}`,
      ]);
      if (!ABOUT_ONE_FILE.includes(code)) break;
    }
    setAdding("");
    if (changed) onChanged?.();
  }

  function remove(id: string) {
    setRemoved((list) => [...list, id]);
    onChanged?.();
  }

  /** What is still there of these, with what was added here on top. */
  function withAdded(files: PatientFile[]) {
    const known = new Set(files.map((file) => file.id));
    return [...added.filter((file) => !known.has(file.id)), ...files].filter(
      (file) => !removed.includes(file.id),
    );
  }

  return {
    adding,
    problems,
    add,
    remove,
    saved: before + added.length - removed.length,
    withAdded,
  };
}

/** The files by name. They open only with the pass from the record behind the password. */
export function FileList({
  files,
  pass,
  locale,
  onRemoved,
}: {
  files: PatientFile[];
  pass: string | null;
  locale: Locale;
  onRemoved: (id: string) => void;
}) {
  const t = translator(locale);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState("");
  const [photo, setPhoto] = useState<{ name: string; url: string } | null>(null);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => void (gone.current = true);
  }, []);
  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function open({ id, name, contentType }: PatientFile) {
    setOpening(true);
    setProblem("");
    const result = await send<Blob>(`/api/files/${id}/open`, { pass }, "POST", {
      read: (response) => response.blob(),
    });
    // The record was put away before the file came: it must not appear any more.
    if (gone.current) return;
    setOpening(false);
    if (!result.ok) {
      const late = result.code === "password_needed";
      return setProblem(late ? t("recordsPassword") : errorText(locale, result.code));
    }
    if (contentType === "application/pdf") download(result.data, name);
    else setPhoto({ name, url: URL.createObjectURL(result.data) });
  }

  return (
    <>
      {files.map((file) => (
        <div key={file.id} className="line-item">
          <span>
            <b>
              <bdi>{file.name}</bdi>
            </b>
            <br />
            <span className="small muted">
              {formatInClinicTime(file.uploadedAt.toISOString(), locale)}
            </span>
          </span>
          <span className="tools">
            {pass && (
              <button
                type="button"
                className="btn outline"
                aria-label={`${t("openAnswers")}: ${file.name}`}
                disabled={opening}
                onClick={() => open(file)}
              >
                {t("openAnswers")}
              </button>
            )}
            <ActionButton
              url={`/api/files/${file.id}`}
              method="DELETE"
              ask={t("removeFileAsk").replace("{name}", () => isolated(file.name))}
              label={`${t("removeFile")}: ${file.name}`}
              className="btn danger"
              locale={locale}
              onDone={() => onRemoved(file.id)}
            >
              {t("removeFile")}
            </ActionButton>
          </span>
        </div>
      ))}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {photo && (
        <Modal title={photo.name} closeLabel={t("close")} onClose={() => setPhoto(null)}>
          {/* From this page's memory: an image service has nothing to do with it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="file-photo" src={photo.url} alt={photo.name} />
        </Modal>
      )}
    </>
  );
}

/**
 * The box to add files, and the list: all of them in the opened record, none while it is
 * closed (`opened` is null), and the new ones on a page that has no record to open.
 */
export default function EarlierFiles({
  files,
  opened,
  locale,
  disabled = false,
  children,
}: {
  files: ReturnType<typeof useEarlierFiles>;
  opened?: { files: PatientFile[]; filesPass: string } | null;
  locale: Locale;
  disabled?: boolean;
  /** The permission to ask for, where the page does not show it anyway. */
  children?: ReactNode;
}) {
  const t = translator(locale);
  const title = useRef<HTMLHeadingElement>(null);
  const listed = opened === null ? [] : files.withAdded(opened?.files ?? []);
  const saved = opened ? listed.length : files.saved;
  const pass = opened?.filesPass ?? null;
  const full = saved >= MAX_FILES;
  const off = disabled || full || files.adding !== "";

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    // Emptied, so that the same file can be chosen again after a refusal.
    event.target.value = "";
    if (!off) void files.add(chosen);
  }

  return (
    <section className="panel stack earlier-files noprint" id="files">
      <h2 ref={title} tabIndex={-1}>
        {t("filesTitle")}
      </h2>
      <p>{t("filesLead")}</p>
      <p className="small muted">{t("filesAtOnce")}</p>
      {children}
      <div className="tools">
        <label className={off ? "btn outline file-btn off" : "btn outline file-btn"}>
          <input
            type="file"
            accept="image/*,application/pdf"
            multiple
            // Not "disabled": that would take the keyboard away from it on every file.
            aria-disabled={off || undefined}
            onClick={(event) => off && event.preventDefault()}
            onChange={choose}
          />
          <Icon name="file" />
          {t("filesAdd")}
        </label>
        <span role="status">
          {files.adding
            ? t("filesAdding").replace("{name}", () => isolated(files.adding))
            : saved > 0 && t("filesSaved").replace("{n}", String(saved))}
        </span>
      </div>
      {full && <p className="quiet">{errorText(locale, "too_many_files")}</p>}
      {files.problems.length > 0 && (
        <div className="error" role="alert">
          {files.problems.map((problem, index) => (
            <p key={index}>{problem}</p>
          ))}
        </div>
      )}
      <FileList
        // A new list for each opening: what was opened from the last one goes with it.
        key={pass}
        files={listed}
        pass={pass}
        locale={locale}
        onRemoved={(id) => {
          files.remove(id);
          title.current?.focus();
        }}
      />
      <HowKept locale={locale} />
    </section>
  );
}

/** The box on a page that does not ask for the permission itself. */
export function AddFiles({
  locale,
  count,
  consented,
}: {
  locale: Locale;
  count: number;
  consented: boolean;
}) {
  const [problem, setProblem] = useState("");
  const consent = useConsent(locale, consented, setProblem);
  const files = useEarlierFiles(locale, count, consent);
  return (
    <EarlierFiles files={files} locale={locale}>
      {consent.box}
      {consent.box && problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </EarlierFiles>
  );
}
