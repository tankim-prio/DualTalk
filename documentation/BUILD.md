# Build আর ইনস্টল: সহজ নির্দেশিকা

Android Studio লাগবে না। GitHub নিজেই ক্লাউডে অ্যাপ (APK) বানিয়ে দেয়।

## ১. Build চালানো
`main` branch-এ `mobile/` বদলালে build নিজে থেকেই শুরু হয়। নিজে চালাতে চাইলে:
1. Repository-র **Actions** ট্যাব খুলুন।
2. বাঁ দিকে **Android build**, ডান দিকে **Run workflow** চাপুন।

## ২. APK নামানো
1. সবচেয়ে নতুন **সবুজ টিক ✅** দেওয়া run খুলুন। লাল ❌ মানে build হয়নি।
2. নিচে **Artifacts** থেকে **dualtalk-test-apk** নামান (৭ দিন থাকে)।
3. zip খুলে `.apk` ফাইলটা ফোনে নিন।

## ৩. ফোনে ইনস্টল
1. ফাইলে চাপুন। Android চাইলে শুধু ওই অ্যাপের জন্য **Allow from this source** চালু করুন।
2. **Install** চাপুন। শেষে অনুমতিটা আবার বন্ধ করে দিতে পারেন।
3. নতুন APK এলে পুরোনোটার ওপরেই ইনস্টল করুন।

এটা শুধু নিজের পরীক্ষার APK, অন্যদের দেবেন না। প্রকাশের আগে আলাদা গোপন signing key বসাতে হবে।

## ৪. সমস্যা হলে
কী চেপেছিলেন আর কী হলো, screenshot সহ Claude-কে জানান।

## Technical details
- Workflow: `.github/workflows/android-build.yml`, JDK 17, `expo prebuild`, `assembleRelease`, arm64-v8a.
- Version code = 100 + GitHub run number.
- Optional local tests: Python **3.11** (see `README.md`). Clone to a short path such as `D:\dev\DualTalk`,
  because very long Windows paths break Python virtual environments.
