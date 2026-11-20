/**
 * E-mail verification codes are a vendor concern (SMTP/API in production), so
 * they go through this entry point like LLM and speech do — never from a route
 * handler or component directly.
 */
export interface VerificationMessage {
  to: string;
  code: string;
}

export interface Notifier {
  sendVerificationCode(message: VerificationMessage): Promise<void>;
}
