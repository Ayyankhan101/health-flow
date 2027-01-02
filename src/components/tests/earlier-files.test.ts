import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorText, translator } from "@/i18n/app";
import type { PatientFile } from "@/lib/server/files";
import { LOCALES, type Locale } from "@/packages/clinical-protocol";
import { photoName, readyToSend } from "../earlier-file";
import { AddFiles, FileList } from "../EarlierFiles";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const box = (locale: Locale, count: number, consented = true) =>
  renderToStaticMarkup(createElement(AddFiles, { locale, count, consented }));

const file = (over: Partial<PatientFile> = {}): PatientFile => ({
  id: "f1",
  name: "Blood report.pdf",
  contentType: "application/pdf",
  sizeBytes: 9,
  uploadedAt: new Date("2027-01-02T07:30:00.000Z"),
  ...over,
});

const list = (locale: Locale, files: PatientFile[], pass: string | null) =>
  renderToStaticMarkup(
    createElement(FileList, { files, pass, locale, onRemoved: () => {} }),
  );

describe("the box to add files from earlier visits", () => {
  it("says what to add, how many are saved and who can open them, in every language", () => {
    for (const locale of LOCALES) {
      const say = translator(locale);
      const html = box(locale, 2);
      expect(html).toContain(say("filesTitle"));
      expect(html).toContain(say("filesLead"));
      expect(html).toContain(say("filesAtOnce"));
      expect(html).toContain(say("filesSaved").replace("{n}", "2"));
      expect(html).toContain(say("howKeptTitle"));
      expect(html).toContain(say("howKeptLink"));
    }
  });

  it("takes photos and PDF files, several at once", () => {
    const input = /<input[^>]*type="file"[^>]*>/.exec(box("en", 0))?.[0] ?? "";
    expect(input).toContain('accept="image/*,application/pdf"');
    expect(input).toContain("multiple");
    expect(input).not.toContain("disabled");
    expect(box("en", 0)).not.toContain("Saved files");
  });

  it("takes no more once the record is full, and says what to do", () => {
    const html = box("ur", 10);
    expect(html).toMatch(/<input[^>]*type="file"[^>]*disabled/);
    expect(html).toContain(errorText("ur", "too_many_files"));
  });

  it("asks for the permission where it is missing", () => {
    expect(box("ur", 0, false)).toContain(translator("ur")("consentLabel"));
    expect(box("ur", 0)).not.toContain(translator("ur")("consentLabel"));
  });
});

describe("the list of files", () => {
  const t = translator("en");

  it("shows each with its day, and buttons that name it", () => {
    const html = list("en", [file(), file({ id: "f2", name: "نسخہ.jpg" })], "pass");
    expect(html).toContain("<bdi>Blood report.pdf</bdi>");
    // 07:30 UTC in Pakistan.
    expect(html).toContain("12:30");
    for (const name of ["Blood report.pdf", "نسخہ.jpg"]) {
      expect(html).toContain(`aria-label="${t("openAnswers")}: ${name}"`);
      expect(html).toContain(`aria-label="${t("removeFile")}: ${name}"`);
    }
  });

  it("offers no opening without the password", () => {
    const html = list("en", [file()], null);
    expect(html).not.toContain(t("openAnswers"));
    expect(html).toContain(`aria-label="${t("removeFile")}: Blood report.pdf"`);
  });
});

describe("a file on its way to the server", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gives a photo the name of what it becomes", () => {
    expect(photoName("IMG_0042.HEIC")).toBe("IMG_0042.jpg");
    expect(photoName("lab.report.png")).toBe("lab.report.jpg");
    expect(photoName("photo")).toBe("photo.jpg");
  });

  it("refuses a PDF that is too large before sending it", async () => {
    const big = new File(["%PDF-", new Uint8Array(3 * 1024 * 1024)], "scan.pdf");
    expect(await readyToSend(big)).toEqual({ ok: false, code: "document_too_large" });
  });

  it("sends a PDF as it is, and takes only the content's word that it is one", async () => {
    // The browser's own reader, as far as it is used here.
    class Reader {
      result = "";
      onload = () => {};
      async readAsDataURL(file: Blob) {
        const bytes = Buffer.from(await file.arrayBuffer());
        this.result = `data:;base64,${bytes.toString("base64")}`;
        this.onload();
      }
    }
    vi.stubGlobal("FileReader", Reader);
    const pdf = new File(["%PDF-1.4 x"], "scan", { type: "" });
    expect(await readyToSend(pdf)).toEqual({
      ok: true,
      data: { filename: "scan", data: Buffer.from("%PDF-1.4 x").toString("base64") },
    });
    // A photo by this name would otherwise leave with the place where it was taken. There
    // is no browser here to draw it anew, so it is refused and not sent as it is.
    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "scan.pdf", {
      type: "application/pdf",
    });
    expect(await readyToSend(photo)).toEqual({ ok: false, code: "invalid_document" });
  });

  it("explains each refusal in every language", () => {
    for (const code of [
      "invalid_document",
      "document_too_large",
      "too_many_files",
      "files_full",
    ]) {
      for (const locale of LOCALES) {
        expect(errorText(locale, code), `${code} ${locale}`).not.toBe(
          errorText(locale, "server_error"),
        );
      }
    }
  });
});
