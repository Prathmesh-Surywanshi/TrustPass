const { getGunData, getGunCollection, putGunData } = require('../db/gunSetup');
const { hashData } = require('../crypto/hash');
const { verifySignature } = require('../crypto/sign');
const { randomUUID } = require('crypto');
const { isValidId } = require('../utils/validation');

async function verifyCredential(req, res) {
  try {
    const { credentialId, verifierName, ruleField, ruleOperator, ruleValue } = req.body;
    const operators = new Set(['>=', '==', '<=', '>', '<', '!=']);

    if (!isValidId(credentialId)) {
      return res.status(400).json({ success: false, error: 'A valid credentialId is required.' });
    }

    if (ruleField && (typeof ruleField !== 'string' || ruleField.length > 100 || !operators.has(ruleOperator) || ruleValue === undefined)) {
      return res.status(400).json({ success: false, error: 'A rule requires a supported operator and a value.' });
    }
    if (verifierName !== undefined && (typeof verifierName !== 'string' || verifierName.trim().length > 120)) {
      return res.status(400).json({ success: false, error: 'Verifier name must be at most 120 characters.' });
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
    let parsedData = credential.data;
    if (typeof credential.data === 'string') {
      try {
        parsedData = JSON.parse(credential.data);
      } catch (e) {
        parsedData = credential.data;
      }
    }

    // 4. Check Data Hash & Signature & Revocation Status
    const isRevoked = credential.status === 'revoked';
    const hashVersion = credential.hashVersion || 1;
    const recomputedHash = hashData(parsedData, hashVersion);
    const tampered = recomputedHash !== credential.dataHash;
    const sigValid = !tampered && verifySignature(credential.dataHash, credential.signature, issuer.publicKey);

    // 5. Evaluate Rule Engine
    let result = 'not_eligible';
    let ruleEvaluated = false;
    let actualValue = null;

    if (isRevoked) {
      result = 'revoked';
    } else if (sigValid) {
      if (ruleField && parsedData && Object.prototype.hasOwnProperty.call(parsedData, ruleField)) {
        actualValue = parsedData[ruleField];
        const numActual = actualValue === '' || actualValue === null ? NaN : Number(actualValue);
        const numRule = ruleValue === '' || ruleValue === null ? NaN : Number(ruleValue);
        const bothNumeric = Number.isFinite(numActual) && Number.isFinite(numRule);
        const targetRule = bothNumeric ? numRule : String(ruleValue);
        const targetActual = bothNumeric ? numActual : String(actualValue);

        if (!bothNumeric && ['>=', '<=', '>', '<'].includes(ruleOperator)) {
          ruleEvaluated = false;
        } else switch (ruleOperator) {
          case '>=':
            ruleEvaluated = targetActual >= targetRule;
            break;
          case '==':
            ruleEvaluated = targetActual === targetRule;
            break;
          case '<=':
            ruleEvaluated = targetActual <= targetRule;
            break;
          case '>':
            ruleEvaluated = targetActual > targetRule;
            break;
          case '<':
            ruleEvaluated = targetActual < targetRule;
            break;
          case '!=':
            ruleEvaluated = targetActual !== targetRule;
            break;
        }

        result = ruleEvaluated ? 'eligible' : 'not_eligible';
      } else if (!ruleField) {
        result = 'valid_credential_no_rule';
      } else {
        result = 'field_not_found';
      }
    } else {
      result = tampered ? 'tampered_data' : 'invalid_signature';
    }

    // 6. Record Transparent Transaction Log
    const transactionId = `TXN-${randomUUID().toUpperCase()}`;
    const transaction = {
      transactionId,
      credentialId,
      verifierName: verifierName || 'Anonymous Verifier',
      ruleApplied: ruleField ? `${ruleField} ${ruleOperator || '=='} ${ruleValue}` : 'Signature & Anti-Tamper Check Only',
      signatureValid: sigValid && !isRevoked,
      tampered,
      isRevoked,
      actualValue: actualValue !== null ? String(actualValue) : 'N/A',
      result,
      checkedAt: new Date().toISOString(),
    };

    await putGunData('transactions', transactionId, transaction);

    return res.json({
      success: true,
      transaction,
      verificationDetails: {
        credentialId,
        issuerId: credential.issuerId,
        issuerName: issuer.name,
        holderId: credential.holderId,
        schemaType: credential.schemaType,
        originalDataHash: credential.dataHash,
        recomputedHash,
        hashVersion,
        tampered,
        signatureValid: sigValid,
        data: parsedData,
      },
    });
  } catch (err) {
    console.error('Error verifying credential:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getTransactions(req, res) {
  try {
    const { credentialId } = req.params;
    if (credentialId !== 'all' && !isValidId(credentialId)) {
      return res.status(400).json({ success: false, error: 'credentialId must be a valid ID or "all".' });
    }
    const allTransactions = await getGunCollection('transactions');

    const filtered = (credentialId && credentialId !== 'all')
      ? allTransactions.filter((t) => t.credentialId === credentialId)
      : allTransactions;

    // Sort descending by checkedAt date
    filtered.sort((a, b) => new Date(b.checkedAt || 0) - new Date(a.checkedAt || 0));

    return res.json({
      success: true,
      transactions: filtered,
    });
  } catch (err) {
    console.error('Error fetching transactions:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { verifyCredential, getTransactions };
