import { SMS, BlacklistListItem, GoSmsErrorCode, SmsError } from '@gosmsge/gosmsge-node';

// Replace 'YOUR_API_KEY_HERE' with your actual API key from https://gosms.ge
// Blacklist calls send the key ONLY in the X-Api-Key header, and the key needs the
// blacklist read / write / delete permission (error 119 otherwise).
const sms = new SMS('YOUR_API_KEY_HERE');

// Filter a recipient list down to numbers that are not opted out
async function filterRecipients(numbers: string[]): Promise<string[]> {
  const { results } = await sms.blacklistCheck(numbers);
  return results.filter(r => !r.blocked && !r.invalid).map(r => r.number as string);
}

// Incremental sync of the opt-out feed into a local store.
// Returns the last seen updatedAt, to pass as updatedSince next time.
async function syncBlacklist(
  store: Map<string, BlacklistListItem>,
  updatedSince?: string
): Promise<string | undefined> {
  let lastUpdatedAt = updatedSince;
  for await (const item of sms.blacklistListAll({ updatedSince, limit: 500 })) {
    const key = `${item.number}:${item.destinationAddr ?? ''}`;
    if (item.deleted) store.delete(key);
    else store.set(key, item);
    lastUpdatedAt = item.updatedAt;
  }
  return lastUpdatedAt;
}

async function main(): Promise<void> {
  try {
    // Opt-out tied to no short code + one tied to short code 91234
    const added = await sms.blacklistAdd([
      { number: '995555111111' },
      { number: '995555222222', destinationAddr: '91234' },
    ]);
    added.results.forEach(r => console.log(`add ${r.input}: ${r.status}`));

    console.log('Allowed:', await filterRecipients(['995555111111', '995555333333']));

    // Only entries WITHOUT a short code: pass an empty string
    const page = await sms.blacklistList({ destinationAddr: '', limit: 10 });
    console.log('Entries without short code:', page.items.length);

    const store = new Map<string, BlacklistListItem>();
    const cursor = await syncBlacklist(store);
    console.log(`Synced ${store.size} active entries, next updatedSince=${cursor}`);

    // Warning: removing a number lets advertising reach that person again.
    // Needs the delete permission (enabled by a GOSMS.ge admin), max 100 per call.
    const removed = await sms.blacklistRemove([{ number: '995555111111' }]);
    removed.results.forEach(r => console.log(`remove ${r.input}: ${r.status}`));
  } catch (error) {
    const smsError = error as SmsError;
    switch (smsError.errorCode) {
      case GoSmsErrorCode.BLACKLIST_PERMISSION_DENIED:
        console.error('API key lacks the required blacklist permission');
        break;
      case GoSmsErrorCode.BLACKLIST_DELETE_LIMIT_REACHED:
        console.error('Daily blacklist delete limit reached');
        break;
      case GoSmsErrorCode.TEMPORARILY_UNAVAILABLE:
        console.error('Temporarily unavailable, retry later');
        break;
      default:
        console.error('Error:', smsError.errorCode, smsError.message);
    }
  }
}

main();
