import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import {
  CreateSavePointDto,
  DriftedDto,
  ExtendFocusSessionDto,
  FinishFocusSessionDto,
  StartFocusSessionDto,
} from './focus.dto';
import { FocusSessionsService } from './focus-sessions.service';
import { FocusService } from './focus.service';

@Controller('focus')
export class FocusController {
  constructor(
    private readonly focusService: FocusService,
    private readonly focusSessionsService: FocusSessionsService,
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

  @Get('stats')
  getStats(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusSessionsService.getStats(workspaceId, timezone);
  }

  @Post('sessions/start')
  startSession(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: StartFocusSessionDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusSessionsService.start(workspaceId, dto);
  }

  @Post('sessions/:id/pause')
  pauseSession(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusSessionsService.pause(workspaceId, id);
  }

  @Post('sessions/:id/resume')
  resumeSession(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusSessionsService.resume(workspaceId, id);
  }

  @Post('sessions/:id/extend')
  extendSession(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ExtendFocusSessionDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusSessionsService.extend(workspaceId, id, dto);
  }

  @Post('sessions/:id/finish')
  finishSession(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: FinishFocusSessionDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.focusSessionsService.finish(workspaceId, id, dto);
  }
}
