import { guessLanguage, stringsFor } from '@/localization/strings';

describe('UI text language', () => {
  it('uses Bangla on Bangla phones and English elsewhere', () => {
    expect(stringsFor('bn-BD').liveTitle).toBe('পাশে আছেন');
    expect(stringsFor('en-US').liveTitle).toBe('Together');
    expect(stringsFor('hi-IN').liveTitle).toBe('Together');
  });

  it('has no empty text', () => {
    for (const locale of ['en', 'bn']) {
      expect(Object.values(stringsFor(locale)).every((s) => s.trim().length > 0)).toBe(true);
    }
  });
});

it('guesses Bangla for phones in Bangladesh, even when they are set to English', () => {
  expect(guessLanguage({ locale: 'en-US', timeZone: 'Asia/Dhaka' })).toBe('bn');
  expect(guessLanguage({ locale: 'bn-IN', timeZone: 'Asia/Kolkata' })).toBe('bn');
  expect(guessLanguage({ locale: 'en-GB', timeZone: 'Europe/London' })).toBe('en');
});
