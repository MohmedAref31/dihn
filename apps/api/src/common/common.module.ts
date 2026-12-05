import { Global, Module } from '@nestjs/common';
import { WorkspaceContextService } from './context/workspace-context.service';

@Global()
@Module({
  providers: [WorkspaceContextService],
  exports: [WorkspaceContextService],
})
export class CommonModule {}
