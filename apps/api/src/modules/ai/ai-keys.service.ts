import { AiKeyStatusDto, AiProviderName } from '@adhd-sec-brain/shared';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  decryptSecret,
  encryptSecret,
  maskApiKey,
} from '../../common/crypto/crypto.util';
import { WorkspaceAiKeyEntity } from '../../database/entities/index';

export const SUPPORTED_AI_PROVIDERS: AiProviderName[] = [
  'gemini',
  'groq',
  'openrouter',
];

@Injectable()
export class AiKeysService {
  private readonly logger = new Logger(AiKeysService.name);

  constructor(
    @InjectRepository(WorkspaceAiKeyEntity)
    private readonly keyRepo: Repository<WorkspaceAiKeyEntity>,
    private readonly configService: ConfigService,
  ) {}

  async listStatus(workspaceId: string): Promise<AiKeyStatusDto[]> {
    const rows = await this.keyRepo.find({ where: { workspaceId } });
    const byProvider = new Map(rows.map((r) => [r.provider, r]));

    return SUPPORTED_AI_PROVIDERS.map((provider) => {
      const found = byProvider.get(provider);
      return {
        provider,
        configured: Boolean(found),
        keyHint: found?.keyHint ?? null,
        updatedAt: found ? found.updatedAt.toISOString() : null,
      };
    });
  }

  async upsertKey(
    workspaceId: string,
    rawProvider: string,
    rawApiKey: string,
  ): Promise<AiKeyStatusDto> {
    const provider = this.assertValidProvider(rawProvider);
    const trimmedKey = rawApiKey.trim();
    if (!trimmedKey) {
      throw new BadRequestException('API key must not be empty');
    }

    const encryptedKey = encryptSecret(trimmedKey, this.getEncryptionSecret());
    const keyHint = maskApiKey(trimmedKey);

    let entity = await this.keyRepo.findOne({
      where: { workspaceId, provider },
    });
    if (entity) {
      entity.encryptedKey = encryptedKey;
      entity.keyHint = keyHint;
    } else {
      entity = this.keyRepo.create({
        workspaceId,
        provider,
        encryptedKey,
        keyHint,
      });
    }

    const saved = await this.keyRepo.save(entity);
    return {
      provider: saved.provider,
      configured: true,
      keyHint: saved.keyHint,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async deleteKey(
    workspaceId: string,
    rawProvider: string,
  ): Promise<{ deleted: true }> {
    const provider = this.assertValidProvider(rawProvider);
    await this.keyRepo.delete({ workspaceId, provider });
    return { deleted: true };
  }

  async getDecryptedKeys(
    workspaceId: string,
  ): Promise<Partial<Record<AiProviderName, string>>> {
    const { keys } = await this.getDecryptedKeysWithDiagnostics(workspaceId);
    return keys;
  }

  async getDecryptedKeysWithDiagnostics(workspaceId: string): Promise<{
    keys: Partial<Record<AiProviderName, string>>;
    failedProviders: AiProviderName[];
  }> {
    const rows = await this.keyRepo.find({ where: { workspaceId } });
    if (rows.length === 0) return { keys: {}, failedProviders: [] };

    const secret = this.getEncryptionSecret();
    const keys: Partial<Record<AiProviderName, string>> = {};
    const failedProviders: AiProviderName[] = [];
    for (const row of rows) {
      try {
        const plain = decryptSecret(row.encryptedKey, secret).trim();
        if (plain) {
          keys[row.provider] = plain;
        }
      } catch (err) {
        failedProviders.push(row.provider);
        this.logger.warn(
          `Failed to decrypt ${row.provider} key for workspace ${workspaceId}: ${
            err instanceof Error ? err.message : 'unknown'
          }`,
        );
      }
    }
    return { keys, failedProviders };
  }

  private assertValidProvider(rawProvider: string): AiProviderName {
    const normalized = rawProvider.trim().toLowerCase() as AiProviderName;
    if (!SUPPORTED_AI_PROVIDERS.includes(normalized)) {
      throw new BadRequestException(
        `Unsupported AI provider: ${rawProvider}. Supported: ${SUPPORTED_AI_PROVIDERS.join(', ')}`,
      );
    }
    return normalized;
  }

  private getEncryptionSecret(): string {
    return (
      this.configService.get<string>('ENCRYPTION_KEY')?.trim() ||
      'dihn-dev-encryption-key-change-in-prod'
    );
  }
}
