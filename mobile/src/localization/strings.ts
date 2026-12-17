/** All UI text lives here, in English and Bangla. `bn` must have every `en` key. */
const en = {
  subtitle: 'Bangla ↔ English voice translator',
  liveTitle: 'Live Conversation',
  liveBody: 'One phone, two people, offline.',
  connectedTitle: 'Connected Call',
  connectedBody: 'Two phones joined by a room code.',
  comingLater: 'Coming in a later update',
  status: 'Early development. Translation does not work yet.',
};

export type Strings = typeof en;

const bn: Strings = {
  subtitle: 'বাংলা ↔ English ভয়েস অনুবাদক',
  liveTitle: 'সরাসরি কথোপকথন',
  liveBody: 'এক ফোনে দুজন, ইন্টারনেট ছাড়া।',
  connectedTitle: 'কানেক্টেড কল',
  connectedBody: 'রুম কোড দিয়ে দুটি ফোন যুক্ত।',
  comingLater: 'পরের আপডেটে আসবে',
  status: 'অ্যাপটি তৈরির শুরুর ধাপে আছে। অনুবাদ এখনো কাজ করে না।',
};

/** Bangla phones get Bangla; every other language gets English. */
export function stringsFor(locale: string): Strings {
  return /^bn\b/i.test(locale) ? bn : en;
}

export function deviceStrings(): Strings {
  return stringsFor(Intl.DateTimeFormat().resolvedOptions().locale);
}
