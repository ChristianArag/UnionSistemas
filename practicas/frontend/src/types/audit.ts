/**
 * Types for the `audit_logs` Firestore collection.
 */

export type AuditAction =
  | "FORM_SAVED"
  | "FORM_VALIDATED"
  | "FORM_STATE_CHANGE"
  | "DOCS_GENERATED"
  | "LOGIN"
  | "LOGOUT";
