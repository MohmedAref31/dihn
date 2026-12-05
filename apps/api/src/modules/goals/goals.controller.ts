import {
  Body,
  Controller,
  Delete,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import {
  CreateGoalDto,
  CreateRecurringStepDto,
  UpdateGoalDto,
  UpdateRecurringStepDto,
} from './goals.dto';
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

  @Delete(':id')
  delete(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.delete(workspaceId, id);
  }

  @Post(':id/next-step')
  generateNextStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.generateNextStep(workspaceId, id);
  }

  @Post(':id/recurring-steps')
  createRecurringStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateRecurringStepDto,
  ) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.createRecurringStep(workspaceId, timezone, id, dto);
  }

  @Patch(':id/recurring-steps/:stepId')
  updateRecurringStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) goalId: string,
    @Param('stepId', new ParseUUIDPipe()) stepId: string,
    @Body() dto: UpdateRecurringStepDto,
  ) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.updateRecurringStep(
      workspaceId,
      timezone,
      goalId,
      stepId,
      dto,
    );
  }

  @Delete(':id/recurring-steps/:stepId')
  deleteRecurringStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) goalId: string,
    @Param('stepId', new ParseUUIDPipe()) stepId: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.goalsService.deleteRecurringStep(workspaceId, goalId, stepId);
  }
}
