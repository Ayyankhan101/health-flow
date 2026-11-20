import type { Notifier, VerificationMessage } from "./types";

/**
 * Dev/test sender: records messages in memory so tests and local development
 * can read the code without an SMTP connection. Nothing leaves the process.
 */
export class FakeNotifier implements Notifier {
  readonly sent: VerificationMessage[] = [];

  async sendVerificationCode(message: VerificationMessage): Promise<void> {
    this.sent.push(message);
  }

  lastCodeFor(email: string): string | undefined {
    for (let i = this.sent.length - 1; i >= 0; i -= 1) {
      if (this.sent[i].to === email) return this.sent[i].code;
    }
    return undefined;
  }
}
