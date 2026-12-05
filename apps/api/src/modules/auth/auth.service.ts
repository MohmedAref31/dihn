import * as crypto from 'node:crypto';
import {
  AuthResponseDto,
  AuthUserDto,
  DEFAULT_LOCALE,
  DEFAULT_TIMEZONE,
} from '@adhd-sec-brain/shared';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  hashPassword,
  signJwt,
  verifyPassword,
} from '../../common/crypto/crypto.util';
import { UserEntity, WorkspaceEntity } from '../../database/entities/index';
import { LoginDto, RegisterDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto, timezone?: string): Promise<AuthResponseDto> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const trimmedName = dto.name.trim();

    const existing = await this.userRepo.findOne({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('هذا البريد الإلكتروني مسجّل بالفعل.');
    }

    const user = await this.dataSource.transaction(async (manager) => {
      const wsRepo = manager.getRepository(WorkspaceEntity);
      const userRepo = manager.getRepository(UserEntity);

      const workspace = await wsRepo.save(
        wsRepo.create({
          id: crypto.randomUUID(),
          name: trimmedName,
          defaultLocale: DEFAULT_LOCALE,
          timezone: timezone || DEFAULT_TIMEZONE,
        }),
      );

      return userRepo.save(
        userRepo.create({
          email: normalizedEmail,
          name: trimmedName,
          passwordHash: hashPassword(dto.password),
          workspaceId: workspace.id,
        }),
      );
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({
      where: { email: normalizedEmail },
    });
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    }

    return this.buildAuthResponse(user);
  }

  async getMe(userId: string): Promise<AuthUserDto> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('User session is no longer valid');
    }
    return this.toAuthUserDto(user);
  }

  private buildAuthResponse(user: UserEntity): AuthResponseDto {
    const secret =
      this.configService.get<string>('JWT_SECRET')?.trim() ||
      'dihn-dev-jwt-secret-change-in-prod';
    const accessToken = signJwt(
      {
        sub: user.id,
        email: user.email,
        workspaceId: user.workspaceId,
      },
      secret,
    );
    return {
      accessToken,
      user: this.toAuthUserDto(user),
    };
  }

  private toAuthUserDto(user: UserEntity): AuthUserDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      workspaceId: user.workspaceId,
    };
  }
}
