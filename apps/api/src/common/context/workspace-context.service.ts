import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORKSPACE_ID,
} from '@adhd-sec-brain/shared';
import { Injectable } from '@nestjs/common';

export interface WorkspaceRequestContext {
  workspaceId: string;
  timezone: string;
}

@Injectable()
export class WorkspaceContextService {
  resolveFromHeaders(headers?: Record<string, string | string[] | undefined>): WorkspaceRequestContext {
    const rawTz = headers?.['x-timezone'];
    const tzCandidate = Array.isArray(rawTz) ? rawTz[0] : rawTz;
    const timezone = this.isValidTimeZone(tzCandidate) ? tzCandidate : DEFAULT_TIMEZONE;

    return {
      workspaceId: DEFAULT_WORKSPACE_ID,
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
