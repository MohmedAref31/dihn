import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORKSPACE_ID,
} from '@adhd-sec-brain/shared';
import { Injectable } from '@nestjs/common';

export interface WorkspaceRequestContext {
  workspaceId: string;
  userId?: string;
  timezone: string;
}

@Injectable()
export class WorkspaceContextService {
  resolveFromHeaders(
    headers?: Record<string, string | string[] | undefined>,
  ): WorkspaceRequestContext {
    const rawTz = headers?.['x-timezone'];
    const tzCandidate = Array.isArray(rawTz) ? rawTz[0] : rawTz;
    const timezone = this.isValidTimeZone(tzCandidate) ? tzCandidate : DEFAULT_TIMEZONE;

    const rawWs = headers?.['x-resolved-workspace-id'];
    const wsCandidate = (Array.isArray(rawWs) ? rawWs[0] : rawWs)?.trim();
    const workspaceId = wsCandidate || DEFAULT_WORKSPACE_ID;

    const rawUser = headers?.['x-resolved-user-id'];
    const userId = (Array.isArray(rawUser) ? rawUser[0] : rawUser)?.trim() || undefined;

    return {
      workspaceId,
      userId,
      timezone,
    };
  }

  private isValidTimeZone(tz?: string): tz is string {
    if (!tz) return false;
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }
}
