import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Public } from '../../common/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Get()
  async check() {
    await this.dataSource.query('SELECT 1');
    return {
      status: 'ok',
      database: 'up',
      ai: {
        geminiConfigured: Boolean(this.configService.get<string>('GEMINI_API_KEY')?.trim()),
        groqConfigured: Boolean(this.configService.get<string>('GROQ_API_KEY')?.trim()),
        openrouterConfigured: Boolean(
          this.configService.get<string>('OPENROUTER_API_KEY')?.trim(),
        ),
        fallback: 'deterministic',
      },
      timestamp: new Date().toISOString(),
    };
  }
}
