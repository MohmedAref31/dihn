import { Body, Controller, Headers, Post } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { CreateSavePointDto, DriftedDto } from './focus.dto';
import { FocusService } from './focus.service';

@Controller('focus')
export class FocusController {
  constructor(
    private readonly focusService: FocusService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Post('drifted')
  drifted(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: DriftedDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusService.drifted(workspaceId, dto);
  }

  @Post('save-point')
  createSavePoint(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: CreateSavePointDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusService.createSavePoint(workspaceId, dto);
  }
}
