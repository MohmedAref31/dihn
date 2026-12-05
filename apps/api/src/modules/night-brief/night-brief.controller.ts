import { Body, Controller, Delete, Headers, Put } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { UpsertNightBriefDto } from './night-brief.dto';
import { NightBriefService } from './night-brief.service';

@Controller('night-brief')
export class NightBriefController {
  constructor(
    private readonly nightBriefService: NightBriefService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Put()
  upsert(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: UpsertNightBriefDto,
  ) {
    const { workspaceId, timezone } =
      this.workspaceContext.resolveFromHeaders(headers);
    return this.nightBriefService.upsertForTomorrow(workspaceId, timezone, dto);
  }

  @Delete()
  clear(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId, timezone } =
      this.workspaceContext.resolveFromHeaders(headers);
    return this.nightBriefService.clearTomorrow(workspaceId, timezone);
  }
}
