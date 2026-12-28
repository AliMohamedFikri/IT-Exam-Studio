export const ADMIN_EMAIL = 'alimohamed1142005@gmail.com';

export interface AdminCheckUser {
  email?: string | null;
  emailVerified?: boolean;
}

/**
 * Checks whether the signed-in user matches the configured admin account.
 * Requires a verified email when `emailVerified` is explicitly provided.
 */
export function isAdminUser(user: AdminCheckUser | null | undefined): boolean {
  if (!user?.email) return false;
  if (user.emailVerified === false) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}
