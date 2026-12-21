import type { Db } from "./db.ts";

export interface OutgoingMail {
  eventId: string;
  kind: "access_code" | "campaign";
  to: string;
  subject: string;
  text: string;
  /**
   * Our id for this message (a delivery's), sent to the provider so a worker that crashed between
   * sending and recording can look the message up instead of sending it twice.
   */
  customId?: string;
  /** A personal QR pass to attach. Never logged, and never stored by the capture mailer. */
  pass?: { token: string; holder: string };
}

export interface SentMail {
  /** The provider's message id (the capture row's id in development). */
  providerRef: string;
}

export interface Mailer {
  send(mail: OutgoingMail): Promise<SentMail | void>;
  /**
   * The provider's id for a message sent earlier with this customId, or undefined if it never
   * arrived. A mailer that can't tell leaves this out, and the delivery stays "sending" (unknown)
   * until someone reconciles it: an ambiguous send is never repeated blindly.
   */
  find?(eventId: string, customId: string): Promise<string | undefined>;
}

/**
 * Development: keeps each message in spct_private.mail_capture and sends nothing anywhere.
 * Runs after the business transaction commits, in its own transaction.
 */
export class CaptureMailer implements Mailer {
  private readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }

  async send(mail: OutgoingMail): Promise<SentMail> {
    const id = crypto.randomUUID();
    // The pass itself stays out of the capture table, like it stays out of logs.
    const text = mail.pass ? `${mail.text}\n\n[Personal QR pass attached for ${mail.pass.holder}]` : mail.text;
    await this.db.transaction(async (tx) => {
      await tx.query("set local role spct_runtime");
      await tx.query("select set_config('spct.event_id', $1, true)", [mail.eventId]);
      await tx.query(
        `insert into spct_private.mail_capture (event_id, id, kind, recipient, subject, body, custom_id)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [mail.eventId, id, mail.kind, mail.to, mail.subject, text, mail.customId ?? null],
      );
    });
    return { providerRef: id };
  }

  find(eventId: string, customId: string): Promise<string | undefined> {
    return this.db.transaction(async (tx) => {
      await tx.query("set local role spct_runtime");
      await tx.query("select set_config('spct.event_id', $1, true)", [eventId]);
      const [row] = await tx.query<{ id: string }>(
        "select id from spct_private.mail_capture where custom_id = $1 order by created_at limit 1",
        [customId],
      );
      return row?.id;
    });
  }
}

/** Sandbox and live sending are not built yet: refuse rather than pretend to deliver. */
export class UnavailableMailer implements Mailer {
  send(): Promise<void> {
    return Promise.reject(new Error("Only SPCT_MAIL_MODE=capture is available."));
  }
}
