import { Body, Controller, Get, Headers, Patch, Post } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { UpdateEnergyDto, UpdateFocusProfileDto } from './workspace.dto';
import { WorkspaceService } from './workspace.service';

@Controller('settings')
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Get('profile')
  getProfile(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.workspaceService.getProfile(workspaceId);
  }

  @Patch('profile')
  updateProfile(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: UpdateFocusProfileDto,
  ) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.workspaceService.updateProfile(workspaceId, timezone, dto);
  }

  @Post('energy')
  setEnergy(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: UpdateEnergyDto,
  ) {
    const { workspaceId, timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.workspaceService.setLiveEnergy(workspaceId, timezone, dto.energy);
  }
}
