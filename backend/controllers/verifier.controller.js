const { gun, getGunData, getGunCollection, getGroupRecords } = require('../db/gunSetup');
const { hashData } = require('../crypto/hash');
const { verifySignature } = require('../crypto/sign');
const { decryptCredentialData } = require('../crypto/credentialData');
const { recordAuditEvent } = require('../audit/auditLog');
const { randomUUID } = require('crypto');

async function getCredentialFields(req, res) {
  try {
    const credentialId = String(req.params.credentialId || '').trim();
    if (!/^CRED-[A-Z0-9]+$/i.test(credentialId)) {
      return res.status(400).json({ success: false, error: 'A valid credential ID is required.' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' was not found.` });
    }

    let payload;
    try { payload = decryptCredentialData(credential.data); } catch {
      return res.status(422).json({ success: false, error: 'Credential payload could not be decrypted.' });
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return res.status(422).json({ success: false, error: 'Credential payload does not contain selectable fields.' });
    }

    return res.json({
      success: true,
      credentialId,
      fields: Object.keys(payload),
    });
  } catch (err) {
    console.error('Error fetching credential fields:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function verifyCredential(req, res) {
  try {
    const { credentialId, ruleField, ruleOperator, ruleValue } = req.body || {};

    if (!credentialId) {
      return res.status(400).json({ success: false, error: 'credentialId is required' });
    }

    if (!/^CRED-[A-Z0-9]+$/i.test(String(credentialId).trim())) {
      return res.status(400).json({ success: false, error: 'A valid credential ID is required.' });
    }
    if (typeof ruleField !== 'string' || !ruleField.trim() || !['>=', '==', '<=', '>', '<', '!='].includes(ruleOperator) || !['string', 'number'].includes(typeof ruleValue) || String(ruleValue).trim() === '' || String(ruleValue).length > 200) {
      return res.status(400).json({ success: false, error: 'Provide a field, supported comparison operator, and threshold.' });
    }

    // 1. Fetch Credential
    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({
        success: false,
        error: `Credential '${credentialId}' not found in GunDB decentralized node.`,
      });
    }

    // 2. Fetch Issuer
    const issuer = await getGunData('issuers', credential.issuerId);
    if (!issuer || !issuer.publicKey) {
      return res.status(404).json({
        success: false,
        error: `Issuer '${credential.issuerId}' public key not found.`,
      });
    }

    // 3. Parse Data Payload
    let parsedData;
    try { parsedData = decryptCredentialData(credential.data); } catch {
      return res.status(422).json({ success: false, error: 'Credential payload could not be decrypted.' });
    }
    if (!parsedData || typeof parsedData !== 'object' || Array.isArray(parsedData)) {
      return res.status(422).json({ success: false, error: 'Credential payload is invalid.' });
    }

    // 4. Check Data Hash & Signature & Revocation Status
    const signedPayload = {
      credentialId: credential.credentialId,
      issuerId: credential.issuerId,
      holderId: credential.holderId,
      schemaType: credential.schemaType,
      issuedAt: credential.issuedAt,
      data: parsedData,
    };
    const recomputedHash = hashData(signedPayload);
    const tampered = recomputedHash !== credential.dataHash;
    const sigValid = !tampered && verifySignature(credential.dataHash, credential.signature, issuer.publicKey);
    const isRevoked = credential.status === 'revoked' || Boolean(credential.revocationSignature);
    const revocationHash = credential.revocationSignature && hashData({
      credentialId: credential.credentialId,
      issuerId: credential.revocationIssuerId,
      status: 'revoked',
      revokedAt: credential.revokedAt,
    });
    const revocationValid = isRevoked && Boolean(
      credential.revocationIssuerId === credential.issuerId && credential.revocationSignature &&
      verifySignature(revocationHash, credential.revocationSignature, issuer.publicKey)
    );

    // 5. Evaluate Rule Engine
    let result = 'not_eligible';
    let ruleEvaluated = false;
    let actualValue = null;

    if (isRevoked && !revocationValid) {
      result = 'invalid_revocation_record';
    } else if (isRevoked) {
      result = 'revoked';
    } else if (sigValid) {
      if (ruleField && parsedData && Object.prototype.hasOwnProperty.call(parsedData, ruleField)) {
        actualValue = parsedData[ruleField];
        if (actualValue === null || ['object', 'undefined'].includes(typeof actualValue)) {
          actualValue = null;
          result = 'field_not_comparable';
        } else {
        const numActual = Number(actualValue);
        const numRule = Number(ruleValue);
        const actualIsNumeric = typeof actualValue === 'number' || (typeof actualValue === 'string' && actualValue.trim() !== '');
        const ruleIsNumeric = typeof ruleValue === 'number' || (typeof ruleValue === 'string' && ruleValue.trim() !== '');
        const bothNumeric = actualIsNumeric && ruleIsNumeric && Number.isFinite(numActual) && Number.isFinite(numRule);
        const targetRule = bothNumeric ? numRule : String(ruleValue);
        const targetActual = bothNumeric ? numActual : String(actualValue);

        switch (ruleOperator) {
          case '>=':
            ruleEvaluated = bothNumeric && targetActual >= targetRule;
            break;
          case '==':
            ruleEvaluated = targetActual === targetRule;
            break;
          case '<=':
            ruleEvaluated = bothNumeric && targetActual <= targetRule;
            break;
          case '>':
            ruleEvaluated = bothNumeric && targetActual > targetRule;
            break;
          case '<':
            ruleEvaluated = bothNumeric && targetActual < targetRule;
            break;
          case '!=':
            ruleEvaluated = targetActual !== targetRule;
            break;
          default:
            return res.status(400).json({ success: false, error: 'Choose a supported comparison operator.' });
        }

        result = ruleEvaluated ? 'eligible' : 'not_eligible';
        }
      } else if (!ruleField) {
        result = 'valid_credential_no_rule';
      } else {
        result = 'field_not_found';
      }
    } else {
      result = tampered ? 'tampered_data' : 'invalid_signature';
    }

    // 6. Record Transparent Transaction Log
    const transactionId = 'TXN-' + randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase();
    const transaction = {
      transactionId,
      credentialId,
      verifierName: req.user.name,
      verifierAccountId: req.user.id,
      ruleApplied: `${ruleField} ${ruleOperator} ${String(ruleValue).slice(0, 200)}`,
      signatureValid: sigValid,
      revocationValid,
      tampered,
      isRevoked,
      result,
      checkedAt: new Date().toISOString(),
    };

    gun.get('transactions').get(transactionId).put(transaction);
    gun.get('verifier_transactions').get(req.user.id).get(transactionId).put(transaction);
    recordAuditEvent(req.user, 'credential_verified', 'credential', credentialId);

    return res.json({
      success: true,
      transaction,
      verificationDetails: {
        credentialId,
        issuerId: credential.issuerId,
        issuerName: issuer.name,
        schemaType: credential.schemaType,
        disclosedValue: actualValue !== null ? String(actualValue) : null,
        tampered,
        signatureValid: sigValid,
        revocationValid,
        disclosedFields: ruleField && Object.prototype.hasOwnProperty.call(parsedData, ruleField)
          ? { [ruleField]: actualValue }
          : {},
      },
    });
  } catch (err) {
    console.error('Error verifying credential:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

function compareClaim(actualValue, ruleOperator, ruleValue) {
  if (actualValue === null || ['object', 'undefined'].includes(typeof actualValue)) return null;
  const numActual = Number(actualValue);
  const numRule = Number(ruleValue);
  const actualNumeric = typeof actualValue === 'number' || (typeof actualValue === 'string' && actualValue.trim() !== '');
  const ruleNumeric = typeof ruleValue === 'number' || (typeof ruleValue === 'string' && String(ruleValue).trim() !== '');
  const numeric = actualNumeric && ruleNumeric && Number.isFinite(numActual) && Number.isFinite(numRule);
  const left = numeric ? numActual : String(actualValue);
  const right = numeric ? numRule : String(ruleValue);
  if (['>', '<', '>=', '<='].includes(ruleOperator) && !numeric) return null;
  switch (ruleOperator) {
    case '>': return left > right;
    case '<': return left < right;
    case '>=': return left >= right;
    case '<=': return left <= right;
    case '==': return left === right;
    case '!=': return left !== right;
    default: return null;
  }
}

async function verifyIssuerGroup(req, res) {
  try {
    const { groupCredentialId, ruleField, ruleOperator, ruleValue } = req.body || {};
    if (typeof groupCredentialId !== 'string' || !/^GROUP-[A-Z0-9]{32}$/i.test(groupCredentialId.trim())) {
      return res.status(400).json({ success: false, error: 'A valid issuer group credential ID is required.' });
    }
    if (typeof ruleField !== 'string' || !ruleField.trim() || !['>=', '==', '<=', '>', '<', '!='].includes(ruleOperator) || !['string', 'number'].includes(typeof ruleValue) || String(ruleValue).trim() === '' || String(ruleValue).length > 200) {
      return res.status(400).json({ success: false, error: 'Provide a field, supported comparison operator, and threshold.' });
    }

    const groupId = groupCredentialId.trim().toUpperCase();
    const field = ruleField.trim();
    const issuers = await getGroupRecords('issuers');
    const issuer = issuers.find((item) => String(item.groupCredentialId || '').toUpperCase() === groupId);
    if (!issuer || !issuer.publicKey) {
      return res.status(404).json({ success: false, error: 'No issuer was found for that group credential ID.' });
    }

    const allCredentials = await getGroupRecords('credentials');
    const credentials = allCredentials.filter((item) => item.issuerId === issuer.issuerId);
    const summary = { totalCredentials: credentials.length, verifiedCredentials: 0, eligibleCount: 0, invalidCredentials: 0, revokedCredentials: 0, missingFieldCount: 0 };

    for (const credential of credentials) {
      let data;
      try { data = decryptCredentialData(credential.data); } catch {
        summary.invalidCredentials += 1;
        continue;
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        summary.invalidCredentials += 1;
        continue;
      }

      const signedPayload = {
        credentialId: credential.credentialId,
        issuerId: credential.issuerId,
        holderId: credential.holderId,
        schemaType: credential.schemaType,
        issuedAt: credential.issuedAt,
        data,
      };
      const tampered = hashData(signedPayload) !== credential.dataHash;
      const signatureValid = !tampered && verifySignature(credential.dataHash, credential.signature, issuer.publicKey);
      const isRevoked = credential.status === 'revoked' || Boolean(credential.revocationSignature);
      const revocationHash = credential.revocationSignature && hashData({
        credentialId: credential.credentialId,
        issuerId: credential.revocationIssuerId,
        status: 'revoked',
        revokedAt: credential.revokedAt,
      });
      const revocationValid = isRevoked && Boolean(
        credential.revocationIssuerId === credential.issuerId && credential.revocationSignature &&
        verifySignature(revocationHash, credential.revocationSignature, issuer.publicKey)
      );

      if (!signatureValid) {
        summary.invalidCredentials += 1;
        continue;
      }
      if (isRevoked) {
        if (revocationValid) summary.revokedCredentials += 1;
        else summary.invalidCredentials += 1;
        continue;
      }

      summary.verifiedCredentials += 1;
      if (!Object.prototype.hasOwnProperty.call(data, field)) {
        summary.missingFieldCount += 1;
        continue;
      }
      if (compareClaim(data[field], ruleOperator, ruleValue) === true) summary.eligibleCount += 1;
    }

    const transactionId = 'TXN-' + randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase();
    const transaction = {
      transactionId,
      credentialId: groupId,
      groupCredentialId: groupId,
      credentialType: 'issuer_group',
      issuerId: issuer.issuerId,
      verifierName: req.user.name,
      verifierAccountId: req.user.id,
      ruleApplied: `${ruleField.trim()} ${ruleOperator} ${String(ruleValue).slice(0, 200)}`,
      signatureValid: summary.totalCredentials > 0 && summary.invalidCredentials === 0,
      result: 'group_verified',
      ...summary,
      checkedAt: new Date().toISOString(),
    };
    gun.get('transactions').get(transactionId).put(transaction);
    gun.get('verifier_transactions').get(req.user.id).get(transactionId).put(transaction);
    recordAuditEvent(req.user, 'issuer_group_verified', 'issuer_group', groupId);

    return res.json({
      success: true,
      transaction,
      verificationDetails: { groupCredentialId: groupId, issuerId: issuer.issuerId, issuerName: issuer.name, ruleField: ruleField.trim(), ruleOperator, ruleValue },
      summary,
    });
  } catch (err) {
    console.error('Error verifying issuer group:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function getTransactions(req, res) {
  try {
    const { credentialId } = req.params;
    const ownTransactions = await getGunCollection(`verifier_transactions/${req.user.id}`);
    const filtered = (credentialId && credentialId !== 'all')
      ? ownTransactions.filter((transaction) => transaction.credentialId === credentialId)
      : ownTransactions;

    // Sort descending by checkedAt date
    filtered.sort((a, b) => new Date(b.checkedAt || 0) - new Date(a.checkedAt || 0));

    return res.json({
      success: true,
      transactions: filtered,
    });
  } catch (err) {
    console.error('Error fetching transactions:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

module.exports = { verifyCredential, verifyIssuerGroup, getTransactions, getCredentialFields };
