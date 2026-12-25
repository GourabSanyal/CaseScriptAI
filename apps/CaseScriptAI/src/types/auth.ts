export type UserRole = 'therapist' | 'patient' | 'guardian';

export type AuthSession = {
  role: UserRole | null;
  displayName: string;
  token: string;
  userId: string;
  createdAt: number;
};
