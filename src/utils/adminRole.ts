import { UserRole } from '../types/exam';

export interface AdminCheckUser {
  emailVerified?: boolean;
}

export interface AdminCheckProfile {
  role?: UserRole | string | null;
}

/**
 * Checks whether the signed-in user holds the server/console-assigned `admin`
 * role on their Firestore profile document (`/users/{uid}`).
 * Requires a verified email when `emailVerified` is explicitly provided.
 */
export function isAdminUser(
  user: AdminCheckUser | null | undefined,
  profile: AdminCheckProfile | null | undefined,
): boolean {
  if (!user || !profile) return false;
  if (user.emailVerified === false) return false;
  return profile.role === 'admin';
}
