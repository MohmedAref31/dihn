import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { CreateBrainDumpDto, TranscribeVoiceDto } from './brain-dumps.dto';
import { BrainDumpsService } from './brain-dumps.service';

@Controller('brain-dumps')
export class BrainDumpsController {
  constructor(
    private readonly brainDumpsService: BrainDumpsService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Get()
  listRecent(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.brainDumpsService.listRecent(workspaceId);
  }

  @Post()
  create(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: CreateBrainDumpDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.brainDumpsService.create(workspaceId, dto);
  }

  @Post('transcribe')
  transcribe(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: TranscribeVoiceDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.brainDumpsService.transcribeVoice(workspaceId, dto);
  }
}
