import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { AiKeysService } from './ai-keys.service';
import { AiRouterService } from './ai-router.service';

export class UpsertAiKeyDto {
  @IsString()
  @MinLength(8)
  @MaxLength(500)
  apiKey!: string;
}

@Controller('settings/ai-keys')
export class AiKeysController {
  constructor(
    private readonly aiKeysService: AiKeysService,
    private readonly aiRouterService: AiRouterService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Get()
  list(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.aiKeysService.listStatus(workspaceId);
  }

  @Put(':provider')
  upsert(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('provider') provider: string,
    @Body() dto: UpsertAiKeyDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.aiKeysService.upsertKey(workspaceId, provider, dto.apiKey);
  }

  @Post(':provider/test')
  test(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('provider') provider: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.aiRouterService.testProviderKey(workspaceId, provider);
  }

  @Delete(':provider')
  remove(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('provider') provider: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.aiKeysService.deleteKey(workspaceId, provider);
  }
}
