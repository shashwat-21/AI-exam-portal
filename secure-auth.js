"use strict";

const crypto = require("crypto");

const DEFAULT_CONFIG = {
  maxFailedAttempts: 5,
  lockoutMinutes: 15,
  sessionMinutes: 60,
  pbkdf2Iterations: 210000,
  keyLength: 32,
  digest: "sha256",
};

class SecureAuthService {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.sessions = new Map();
  }

  hashPassword(password, saltHex = null) {
    const salt = saltHex ? Buffer.from(saltHex, "hex") : crypto.randomBytes(16);
    const hash = crypto
      .pbkdf2Sync(
        password,
        salt,
        this.config.pbkdf2Iterations,
        this.config.keyLength,
        this.config.digest
      )
      .toString("hex");
    return { saltHex: salt.toString("hex"), passwordHash: hash };
  }

  verifyPassword(password, saltHex, expectedHash) {
    const { passwordHash } = this.hashPassword(password, saltHex);
    const left = Buffer.from(passwordHash, "hex");
    const right = Buffer.from(expectedHash, "hex");
    if (left.length !== right.length) return false;
    return crypto.timingSafeEqual(left, right);
  }

  isLocked(userRow) {
    if (!userRow.locked_until_utc) return false;
    return Date.now() < new Date(userRow.locked_until_utc).getTime();
  }

  applyFailedAttemptState(userRow) {
    const failedAttempts = Number(userRow.failed_attempts || 0) + 1;
    const lockUntil =
      failedAttempts >= this.config.maxFailedAttempts
        ? new Date(Date.now() + this.config.lockoutMinutes * 60 * 1000).toISOString()
        : null;

    return {
      failed_attempts: failedAttempts,
      locked_until_utc: lockUntil,
    };
  }

  clearFailedAttemptState() {
    return {
      failed_attempts: 0,
      locked_until_utc: null,
    };
  }

  createSession(user) {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + this.config.sessionMinutes * 60 * 1000).toISOString();
    const payload = {
      user_id: user.id,
      role: user.role,
      email: user.email,
      expires_utc: expiresAt,
    };
    this.sessions.set(token, payload);
    return token;
  }

  validateSession(token) {
    const payload = this.sessions.get(token);
    if (!payload) return null;
    if (Date.now() >= new Date(payload.expires_utc).getTime()) {
      this.sessions.delete(token);
      return null;
    }
    return payload;
  }

  revokeSession(token) {
    this.sessions.delete(token);
  }
}

module.exports = { SecureAuthService };
