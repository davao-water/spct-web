import type { Db } from "./db.ts";

export interface OutgoingMail {
  eventId: string;
  kind: "access_code";
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(mail: OutgoingMail): Promise<void>;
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

  send(mail: OutgoingMail): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.query("set local role spct_runtime");
      await tx.query("select set_config('spct.event_id', $1, true)", [mail.eventId]);
      await tx.query(
        `insert into spct_private.mail_capture (event_id, id, kind, recipient, subject, body)
         values ($1, $2, $3, $4, $5, $6)`,
        [mail.eventId, crypto.randomUUID(), mail.kind, mail.to, mail.subject, mail.text],
      );
    });
  }
}

/** Sandbox and live sending are not built yet: refuse rather than pretend to deliver. */
export class UnavailableMailer implements Mailer {
  send(): Promise<void> {
    return Promise.reject(new Error("Only SPCT_MAIL_MODE=capture is available."));
  }
}
