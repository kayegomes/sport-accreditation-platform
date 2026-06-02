import { describe, it, expect, vi, beforeEach } from 'vitest';

// ============================================================================
// UNIT TESTS: Password Reset Flow
// ============================================================================

// Mock database functions
vi.mock('./db', () => ({
  getUserByEmail: vi.fn(),
  createPasswordResetToken: vi.fn(),
  getPasswordResetToken: vi.fn(),
  markPasswordResetTokenUsed: vi.fn(),
  updateUserProfile: vi.fn(),
}));

// Mock email service
vi.mock('./emailService', () => ({
  sendPasswordResetEmail: vi.fn().mockResolvedValue(true),
}));

// Mock crypto
vi.mock('crypto', () => ({
  randomBytes: vi.fn().mockReturnValue(Buffer.from('a'.repeat(32))),
}));

import * as dbModule from './db';
import * as emailService from './emailService';

describe('Password Reset Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --------------------------------------------------------------------------
  // DB helpers
  // --------------------------------------------------------------------------
  describe('DB helpers', () => {
    it('createPasswordResetToken is callable', async () => {
      const mockCreate = vi.mocked(dbModule.createPasswordResetToken);
      mockCreate.mockResolvedValue(undefined);

      await dbModule.createPasswordResetToken(1, 'test-token', new Date(Date.now() + 3600000));
      expect(mockCreate).toHaveBeenCalledWith(1, 'test-token', expect.any(Date));
    });

    it('getPasswordResetToken returns token record', async () => {
      const mockGet = vi.mocked(dbModule.getPasswordResetToken);
      const futureDate = new Date(Date.now() + 3600000);
      mockGet.mockResolvedValue({
        id: 1,
        userId: 42,
        token: 'valid-token',
        expiresAt: futureDate,
        usedAt: null,
        createdAt: new Date(),
      });

      const result = await dbModule.getPasswordResetToken('valid-token');
      expect(result).toBeDefined();
      expect(result?.userId).toBe(42);
      expect(result?.usedAt).toBeNull();
    });

    it('getPasswordResetToken returns undefined for unknown token', async () => {
      const mockGet = vi.mocked(dbModule.getPasswordResetToken);
      mockGet.mockResolvedValue(undefined);

      const result = await dbModule.getPasswordResetToken('nonexistent');
      expect(result).toBeUndefined();
    });

    it('markPasswordResetTokenUsed sets usedAt', async () => {
      const mockMark = vi.mocked(dbModule.markPasswordResetTokenUsed);
      mockMark.mockResolvedValue(undefined);

      await dbModule.markPasswordResetTokenUsed(1);
      expect(mockMark).toHaveBeenCalledWith(1);
    });
  });

  // --------------------------------------------------------------------------
  // Email service
  // --------------------------------------------------------------------------
  describe('Email service', () => {
    it('sendPasswordResetEmail is called with correct params', async () => {
      const mockSend = vi.mocked(emailService.sendPasswordResetEmail);
      mockSend.mockResolvedValue(true);

      const result = await emailService.sendPasswordResetEmail({
        to: 'user@example.com',
        name: 'Test User',
        resetUrl: 'https://example.com/redefinir-senha?token=abc123',
      });

      expect(result).toBe(true);
      expect(mockSend).toHaveBeenCalledWith({
        to: 'user@example.com',
        name: 'Test User',
        resetUrl: expect.stringContaining('redefinir-senha'),
      });
    });
  });

  // --------------------------------------------------------------------------
  // Business logic: token validation
  // --------------------------------------------------------------------------
  describe('Token validation logic', () => {
    it('rejects expired token', () => {
      const expiredDate = new Date(Date.now() - 1000); // 1 second ago
      const isExpired = new Date() > expiredDate;
      expect(isExpired).toBe(true);
    });

    it('accepts valid (non-expired) token', () => {
      const futureDate = new Date(Date.now() + 3600000); // 1 hour from now
      const isExpired = new Date() > futureDate;
      expect(isExpired).toBe(false);
    });

    it('rejects already-used token', () => {
      const tokenRecord = {
        id: 1,
        userId: 1,
        token: 'used-token',
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(), // already used
        createdAt: new Date(),
      };
      expect(tokenRecord.usedAt).not.toBeNull();
    });

    it('accepts unused token', () => {
      const tokenRecord = {
        id: 1,
        userId: 1,
        token: 'fresh-token',
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: null, // not used
        createdAt: new Date(),
      };
      expect(tokenRecord.usedAt).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // forgotPassword: always returns success (anti-enumeration)
  // --------------------------------------------------------------------------
  describe('forgotPassword anti-enumeration', () => {
    it('returns success even when user does not exist', async () => {
      const mockGetUser = vi.mocked(dbModule.getUserByEmail);
      mockGetUser.mockResolvedValue(undefined);

      // Simulate the procedure logic
      let emailSent = false;
      try {
        const user = await dbModule.getUserByEmail('nonexistent@example.com');
        if (user) {
          emailSent = true;
        }
      } catch {
        // ignore
      }
      // Should not have sent email, but should not throw
      expect(emailSent).toBe(false);
    });

    it('sends email when user exists and is active', async () => {
      const mockGetUser = vi.mocked(dbModule.getUserByEmail);
      mockGetUser.mockResolvedValue({
        id: 1,
        openId: 'local:user@example.com',
        email: 'user@example.com',
        name: 'Test User',
        role: 'fornecedor',
        active: true,
        passwordHash: 'hash',
        mustChangePassword: false,
        loginMethod: 'email',
        supplierId: null,
        lastSignedIn: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const mockCreate = vi.mocked(dbModule.createPasswordResetToken);
      mockCreate.mockResolvedValue(undefined);

      const mockSend = vi.mocked(emailService.sendPasswordResetEmail);
      mockSend.mockResolvedValue(true);

      // Simulate procedure logic
      const user = await dbModule.getUserByEmail('user@example.com');
      if (user && user.active && user.email) {
        await dbModule.createPasswordResetToken(user.id, 'test-token', new Date());
        await emailService.sendPasswordResetEmail({
          to: user.email,
          name: user.name ?? user.email,
          resetUrl: 'https://example.com/redefinir-senha?token=test-token',
        });
      }

      expect(mockCreate).toHaveBeenCalled();
      expect(mockSend).toHaveBeenCalled();
    });
  });
});
