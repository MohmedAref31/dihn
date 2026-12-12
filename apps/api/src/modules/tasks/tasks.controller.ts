import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import {
  CreateTaskDto,
  SweepStaleTasksDto,
  ToggleMicroStepDto,
  UpdateTaskDto,
} from './tasks.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Get('board')
  getBoard(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.getBoard(workspaceId, timezone);
  }

  @Post()
  createTask(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: CreateTaskDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.createTask(workspaceId, dto);
  }

  @Post('sweep-stale')
  sweepStaleTasks(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: SweepStaleTasksDto,
  ) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.sweepStaleTasks(workspaceId, timezone, dto);
  }

  @Post('pick-easier')
  pickEasierTask(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.pickEasierTask(workspaceId);
  }

  @Patch(':id')
  updateTask(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.updateTask(workspaceId, id, dto);
  }

  @Delete(':id')
  deleteTask(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.deleteTask(workspaceId, id);
  }

  @Post(':id/stuck')
  shrinkEntryStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.shrinkEntryStep(workspaceId, id);
  }

  @Post(':id/close-10')
  close10(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.getOrCreateClose10(workspaceId, id);
  }

  @Patch(':id/micro-steps/:stepId')
  toggleMicroStep(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) taskId: string,
    @Param('stepId', new ParseUUIDPipe()) stepId: string,
    @Body() dto: ToggleMicroStepDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.tasksService.toggleMicroStep(workspaceId, taskId, stepId, dto);
  }
}
