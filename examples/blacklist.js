const { SMS } = require('../dist');

// Replace 'YOUR_API_KEY_HERE' with your actual API key from https://gosms.ge
// The key needs the blacklist read/write permission. The SDK sends it in the
// X-Api-Key header for blacklist calls.
const sms = new SMS('YOUR_API_KEY_HERE');

async function main() {
  // Add an opt-out
  const added = await sms.blacklistAdd([{ number: '995555555555' }]);
  console.log('Add:', added.results);
  // Response: { success: true, results: [{ input, number, status: 'added' | 'exists' | 'invalid' }] }

  // Check numbers before sending
  const checked = await sms.blacklistCheck(['995555555555', '995555000000']);
  console.log('Check:', checked.results);
  // Response: { success: true, results: [{ input, number, blocked, invalid? }] }

  // Read the whole feed (follows nextCursor automatically)
  for await (const item of sms.blacklistListAll({ limit: 500 })) {
    console.log(item.number, item.destinationAddr, item.deleted ? 'removed' : 'active');
  }
}

main().catch(err => console.log('Error:', err.errorCode, err.message));
