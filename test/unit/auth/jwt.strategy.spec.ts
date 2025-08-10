import { Test, TestingModule } from '@nestjs/testing';
import { JwtStrategy } from '../../../src/auth/strategies/jwt.strategy';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../../../src/auth/auth.service';
import { UnauthorizedException } from '@nestjs/common';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let authService: AuthService;

  const mockUser = {
    id: '1',
    email: 'test@example.com',
    role: 'customer',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('secretKey'),
          },
        },
        {
          provide: AuthService,
          useValue: {
            verifyPayload: jest.fn(),
          },
        },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
    authService = module.get<AuthService>(AuthService);
  });

  describe('validate', () => {
    it('should return user when payload is valid', async () => {
      const payload = { email: mockUser.email, sub: mockUser.id };
      jest.spyOn(authService, 'verifyPayload').mockResolvedValue(mockUser as any);

      const result = await strategy.validate(payload);
      expect(result).toEqual(mockUser);
      expect(authService.verifyPayload).toHaveBeenCalledWith(payload);
    });

    it('should throw UnauthorizedException when payload is invalid', async () => {
      const payload = { email: 'invalid@example.com', sub: '2' };
      jest.spyOn(authService, 'verifyPayload').mockRejectedValue(new UnauthorizedException());

      await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);
    });
  });
});
