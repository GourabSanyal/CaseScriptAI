import { randomBytes, randomUUID } from 'node:crypto';
import type { UserRole } from './auth-token.js';
import type { SessionStatus } from './session-state-machine.js';

export interface CloudUser {
  id: string;
  role: UserRole;
  displayName: string;
}

export interface CloudSession {
  id: string;
  therapistId: string;
  patientId: string | null;
  status: SessionStatus;
  inviteCode: string;
  assignedPatientId: string | null;
  inviteExpiresAt: number;
  inviteRevokedAt: number | null;
  joinedAt: number | null;
  egressId: string | null;
  audioObjectKey: string | null;
  needsBackupUpload: boolean;
  failureCode: string | null;
}

export type ServiceErrorCode =
  | 'forbidden_role'
  | 'session_not_found'
  | 'invalid_invite'
  | 'invite_expired'
  | 'invite_revoked'
  | 'wrong_patient';

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ServiceErrorCode; status: number };

export class InMemorySessionStore {
  private readonly users = new Map<string, CloudUser>();
  private readonly pairings = new Set<string>();
  private readonly sessions = new Map<string, CloudSession>();

  upsertUser(user: CloudUser): CloudUser {
    this.users.set(user.id, user);
    return user;
  }

  assignPatient(therapistId: string, patientId: string): void {
    this.pairings.add(`${therapistId}:${patientId}`);
  }

  isPaired(therapistId: string, patientId: string): boolean {
    return this.pairings.has(`${therapistId}:${patientId}`);
  }

  createSession(input: {
    therapistId: string;
    role: UserRole;
    assignedPatientId?: string;
    inviteTtlMs?: number;
    nowMs?: number;
  }): ServiceResult<CloudSession> {
    if (input.role !== 'therapist') {
      return { ok: false, code: 'forbidden_role', status: 403 };
    }
    const now = input.nowMs ?? Date.now();
    const session: CloudSession = {
      id: `sess_${randomUUID()}`,
      therapistId: input.therapistId,
      patientId: null,
      status: 'scheduled',
      inviteCode: randomBytes(4).toString('hex').toUpperCase(),
      assignedPatientId: input.assignedPatientId ?? null,
      inviteExpiresAt: now + (input.inviteTtlMs ?? 30 * 60 * 1000),
      inviteRevokedAt: null,
      joinedAt: null,
      egressId: null,
      audioObjectKey: null,
      needsBackupUpload: false,
      failureCode: null,
    };
    if (session.assignedPatientId) {
      this.assignPatient(session.therapistId, session.assignedPatientId);
    }
    this.sessions.set(session.id, session);
    return { ok: true, data: session };
  }

  revokeInvite(input: {
    sessionId: string;
    therapistId: string;
    role: UserRole;
    nowMs?: number;
  }): ServiceResult<CloudSession> {
    if (input.role !== 'therapist') {
      return { ok: false, code: 'forbidden_role', status: 403 };
    }
    const session = this.sessions.get(input.sessionId);
    if (!session || session.therapistId !== input.therapistId) {
      return { ok: false, code: 'session_not_found', status: 404 };
    }
    session.inviteRevokedAt = input.nowMs ?? Date.now();
    return { ok: true, data: session };
  }

  joinSession(input: {
    sessionId: string;
    patientId: string;
    role: UserRole;
    inviteCode: string;
    nowMs?: number;
  }): ServiceResult<{ session: CloudSession; idempotent: boolean }> {
    if (input.role !== 'patient') {
      return { ok: false, code: 'forbidden_role', status: 403 };
    }
    const session = this.sessions.get(input.sessionId);
    if (!session) {
      return { ok: false, code: 'session_not_found', status: 404 };
    }
    if (session.patientId === input.patientId) {
      return { ok: true, data: { session, idempotent: true } };
    }
    if (session.patientId && session.patientId !== input.patientId) {
      return { ok: false, code: 'wrong_patient', status: 403 };
    }
    if (session.assignedPatientId && session.assignedPatientId !== input.patientId) {
      return { ok: false, code: 'wrong_patient', status: 403 };
    }
    if (session.inviteCode !== input.inviteCode.trim().toUpperCase()) {
      return { ok: false, code: 'invalid_invite', status: 403 };
    }
    if (session.inviteRevokedAt !== null) {
      return { ok: false, code: 'invite_revoked', status: 410 };
    }
    const now = input.nowMs ?? Date.now();
    if (now > session.inviteExpiresAt) {
      return { ok: false, code: 'invite_expired', status: 410 };
    }

    session.patientId = input.patientId;
    session.status = 'live';
    session.joinedAt = now;
    this.assignPatient(session.therapistId, input.patientId);
    return { ok: true, data: { session, idempotent: false } };
  }

  findSessionByInviteCode(inviteCode: string): CloudSession | null {
    const code = inviteCode.trim().toUpperCase();
    for (const session of this.sessions.values()) {
      if (session.inviteCode === code) return session;
    }
    return null;
  }

  getSessionForParticipant(sessionId: string, userId: string): ServiceResult<CloudSession> {
    const session = this.sessions.get(sessionId);
    if (!session) return { ok: false, code: 'session_not_found', status: 404 };
    if (session.therapistId !== userId && session.patientId !== userId) {
      return { ok: false, code: 'wrong_patient', status: 403 };
    }
    return { ok: true, data: session };
  }

  attachRecording(sessionId: string, egressId: string, objectKey: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.egressId = egressId;
    session.audioObjectKey = objectKey;
  }

  markFinalized(sessionId: string, objectKey: string): CloudSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    session.audioObjectKey = objectKey;
    session.needsBackupUpload = false;
    session.failureCode = null;
    session.status = 'queued';
    return session;
  }

  markNeedsBackup(sessionId: string): CloudSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    session.status = 'selecting_audio';
    session.needsBackupUpload = true;
    return session;
  }

  markFailed(sessionId: string, reasonCode: string): CloudSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    session.status = 'failed';
    session.failureCode = reasonCode;
    return session;
  }
}
