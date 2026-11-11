/**
 * Connector types shared by the server store and the client editor.
 *
 * Deliberately free of `server-only` and of any I/O: the admin SMTP form is a client
 * component, so it cannot import the store module (which is server-only). Keeping
 * the field shape here means the form and the store agree on one definition instead
 * of two that drift.
 */

/** Where the effective configuration came from, so "on" is never ambiguous. */
export type ConnectorSource = "database" | "environment" | "none"

/** The non-secret SMTP fields the owner edits. The password is never part of this. */
export type SmtpConnectorFields = {
  host: string
  port: string
  secure: string
  from: string
  user: string
  heloName: string
}
