import { Body, Controller, Headers, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { CreateGoalDto, UpdateGoalDto } from './goals.dto';
import { GoalsService } from './goals.service';

@Controller('goals')
export class GoalsController {
  constructor(
    private readonly goalsService: GoalsService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Post()
  create(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: CreateGoalDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.create(workspaceId, dto);
  }

  @Patch(':id')
  update(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateGoalDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.update(workspaceId, id, dto);
  }

  @Post(':id/next-step')
  generateNextStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.generateNextStep(workspaceId, id);
  }
}
