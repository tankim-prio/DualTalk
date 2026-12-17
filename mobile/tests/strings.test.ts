import { stringsFor } from '@/localization/strings';

describe('UI text language', () => {
  it('uses Bangla on Bangla phones and English elsewhere', () => {
    expect(stringsFor('bn-BD').liveTitle).toBe('সরাসরি কথোপকথন');
    expect(stringsFor('en-US').liveTitle).toBe('Live Conversation');
    expect(stringsFor('hi-IN').liveTitle).toBe('Live Conversation');
  });

  it('has no empty text', () => {
    for (const locale of ['en', 'bn']) {
      expect(Object.values(stringsFor(locale)).every((s) => s.trim().length > 0)).toBe(true);
    }
  });
});
