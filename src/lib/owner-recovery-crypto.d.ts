import type { KeyObject } from 'node:crypto';

export declare const OWNER_CODE_ALPHABET: string;
export declare const OWNER_CODE_RANDOM_LENGTH: number;
export declare const RECOVERY_ENVELOPE_VERSION: 'v1';

export interface RecoveryKeyPairResult {
  publicKey: string;
  privateKeyPem: string;
  fingerprint: string;
  encrypted: boolean;
}

export declare function generateOwnerCode(): string;
export declare function normalizeOwnerCode(code: string): string;
export declare function formatOwnerCode(code: string): string;
export declare function computeOwnerCodeLookupWithSecret(
  code: string,
  secret: string
): string;
export declare function hashOwnerCode(code: string): string;
export declare function verifyOwnerCode(
  code: string,
  storedHash: string
): boolean;

export declare function isEncryptedPrivateKeyPem(pemText: string): boolean;
export declare function parseRecoveryPublicKey(
  input: string | KeyObject
): KeyObject;
export declare function parseRecoveryPrivateKey(
  input: string | KeyObject,
  passphrase?: string
): KeyObject;
export declare function exportRecoveryPublicKey(
  publicKeyInput: string | KeyObject
): string;
export declare function deriveRecoveryPublicKey(
  privateKeyInput: string | KeyObject,
  passphrase?: string
): string;
export declare function getRecoveryPublicKeyFingerprint(
  publicKeyInput: string | KeyObject
): string;
export declare function generateRecoveryKeyPair(options?: {
  passphrase?: string;
}): RecoveryKeyPairResult;

export declare function sealOwnerCodeForRecovery(
  ownerCode: string,
  slug: string,
  publicKeyInput: string | KeyObject
): string;

export declare function openOwnerCodeRecovery(
  sealedPayload: string,
  slug: string,
  privateKeyInput: string | KeyObject,
  passphrase?: string
): string;
