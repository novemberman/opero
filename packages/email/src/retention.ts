export const EMAIL_RETENTION_DAYS_DEFAULT = 90;

export function computeEmailRetentionUntil(
  from: Date,
  retentionDays: number = EMAIL_RETENTION_DAYS_DEFAULT,
): Date {
  const days = Math.min(Math.max(Math.floor(retentionDays), 1), 3650);
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export function isEmailPurgeEligible(input: {
  retentionUntil: Date | null | undefined;
  legalHold: boolean;
  purgedAt: Date | null | undefined;
  at?: Date;
}): boolean {
  if (input.legalHold) return false;
  if (input.purgedAt) return false;
  if (!input.retentionUntil) return false;
  const at = input.at ?? new Date();
  return input.retentionUntil.getTime() < at.getTime();
}
