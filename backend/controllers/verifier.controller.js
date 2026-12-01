const { gun, getGunData, getGunCollection } = require('../db/gunSetup');
const { hashData } = require('../crypto/hash');
const { verifySignature } = require('../crypto/sign');
const { v4: uuidv4 } = require('uuid');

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

    let payload = credential.data;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        return res.status(422).json({ success: false, error: 'Credential payload is not a valid object.' });
      }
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
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function verifyCredential(req, res) {
  try {
    const { credentialId, verifierName, ruleField, ruleOperator, ruleValue } = req.body;

    if (!credentialId) {
      return res.status(400).json({ success: false, error: 'credentialId is required' });
    }

    // 1. Fetch Credential
    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(444).json({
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
    const recomputedHash = hashData(parsedData);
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
        const numActual = Number(actualValue);
        const numRule = Number(ruleValue);
        const targetRule = isNaN(numRule) ? ruleValue : numRule;
        const targetActual = isNaN(numActual) ? actualValue : numActual;

        switch (ruleOperator) {
          case '>=':
            ruleEvaluated = targetActual >= targetRule;
            break;
          case '==':
            ruleEvaluated = targetActual == targetRule; // lenient comparison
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
            ruleEvaluated = targetActual != targetRule;
            break;
          default:
            ruleEvaluated = true; // if no operator specified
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
    const transactionId = 'TXN-' + uuidv4().slice(0, 8).toUpperCase();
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

    gun.get('transactions').get(transactionId).put(transaction);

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

module.exports = { verifyCredential, getTransactions, getCredentialFields };
