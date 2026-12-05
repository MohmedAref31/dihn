import {
  Body,
  Controller,
  Delete,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import {
  CreateParkedCaptureDto,
  PromoteParkedCaptureDto,
} from './parking-lot.dto';
import { ParkingLotService } from './parking-lot.service';

@Controller('parking-lot')
export class ParkingLotController {
  constructor(
    private readonly parkingLotService: ParkingLotService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Post()
  create(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: CreateParkedCaptureDto,
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.parkingLotService.create(workspaceId, dto);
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
