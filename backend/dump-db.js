const { getGunCollection } = require('./db/gunSetup');

async function dumpDatabase() {
  console.log('\n==================================================');
  console.log('   🔍 TRUSTPASS - GUNDB DECENTRALIZED DB DUMP   ');
  console.log('==================================================\n');

  try {
    const issuers = await getGunCollection('issuers');
    console.log(`📌 1. ISSUERS (${issuers.length} records):`);
    console.log(JSON.stringify(issuers, null, 2));
    console.log('\n--------------------------------------------------\n');

    const holders = await getGunCollection('holders');
    console.log(`📌 2. HOLDERS (${holders.length} records):`);
    console.log(JSON.stringify(holders, null, 2));
    console.log('\n--------------------------------------------------\n');

    const credentials = await getGunCollection('credentials');
    console.log(`📌 3. CREDENTIALS (${credentials.length} records):`);
    const parsedCreds = credentials.map(c => {
      let d = c.data;
      if (typeof c.data === 'string') {
        try { d = JSON.parse(c.data); } catch(e){}
      }
      return { ...c, data: d };
    });
    console.log(JSON.stringify(parsedCreds, null, 2));
    console.log('\n--------------------------------------------------\n');

    const transactions = await getGunCollection('transactions');
    console.log(`📌 4. TRANSACTIONS / AUDIT LEDGER (${transactions.length} records):`);
    console.log(JSON.stringify(transactions, null, 2));
    console.log('\n==================================================\n');

    process.exit(0);
  } catch (err) {
    console.error('Error dumping GunDB:', err);
    process.exit(1);
  }
}

dumpDatabase();
