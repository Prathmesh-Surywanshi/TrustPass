const { generateKeyPair } = require('./crypto/keys');
const { hashData } = require('./crypto/hash');
const { signHash, verifySignature } = require('./crypto/sign');

console.log('--- STARTING TRUSTPASS CRYPTO INTEGRATION TEST ---');

// 1. Generate KeyPair and DID
const issuerKeys = generateKeyPair();
console.log('✅ Generated Issuer DID:', issuerKeys.did);
console.log('  Public Key DER hex length:', issuerKeys.publicKey.length);

// 2. Hash Credential Payload
const dataPayload = { name: 'Rahul Sharma', PCM: 89, rollNo: '2026-CS-101' };
const hash = hashData(dataPayload);
console.log('✅ SHA-256 Data Hash:', hash);

// 3. Sign Hash
const signature = signHash(hash, issuerKeys.privateKey);
console.log('✅ Ed25519 Signature Base64:', signature);

// 4. Verify Valid Signature
const isValid = verifySignature(hash, signature, issuerKeys.publicKey);
console.log('✅ Verification with original public key:', isValid ? 'PASS' : 'FAIL');

// 5. Test Tampered Payload
const tamperedPayload = { name: 'Rahul Sharma', PCM: 95, rollNo: '2026-CS-101' };
const tamperedHash = hashData(tamperedPayload);
const isTamperedValid = verifySignature(tamperedHash, signature, issuerKeys.publicKey);
console.log('✅ Anti-tamper verification (tampered PCM: 95):', !isTamperedValid ? 'PASS (Tamper Detected)' : 'FAIL');

if (isValid && !isTamperedValid) {
  console.log('🎉 ALL CRYPTO TESTS PASSED SUCCESSFULLY!');
} else {
  console.error('❌ CRYPTO TEST FAILED');
  process.exit(1);
}
