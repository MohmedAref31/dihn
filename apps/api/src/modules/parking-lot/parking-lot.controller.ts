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
  Query,
} from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import {
  CreateParkedCaptureDto,
  PromoteParkedCaptureDto,
  UpdateMemoryNoteDto,
} from './parking-lot.dto';
import { ParkingLotService } from './parking-lot.service';

@Controller('parking-lot')
export class ParkingLotController {
  constructor(
    private readonly parkingLotService: ParkingLotService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Get('fetch-meta')
  fetchMeta(@Query('url') url: string) {
    return this.parkingLotService.fetchMeta(url);
  }

  @Post()
  create(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: CreateParkedCaptureDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.parkingLotService.create(workspaceId, dto);
  }

  @Patch(':id')
  update(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateMemoryNoteDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.parkingLotService.update(workspaceId, id, dto);
  }

  @Post(':id/promote')
  promote(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PromoteParkedCaptureDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.parkingLotService.promote(workspaceId, id, dto);
  }

  @Delete(':id')
  remove(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.parkingLotService.remove(workspaceId, id);
  }
}
