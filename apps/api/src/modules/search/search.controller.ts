import { Controller, Get, Headers, Query } from '@nestjs/common';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(
    private readonly searchService: SearchService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Get()
  search(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Query('q') q = '',
  ) {
    const { workspaceId } = this.workspaceContext.resolveFromHeaders(headers);
    return this.searchService.search(workspaceId, q);
  }
}
