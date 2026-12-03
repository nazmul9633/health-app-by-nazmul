# Health App By Nazmul — v0.3 starter

এটি একটি প্রাথমিক ওয়েব/PWA starter; পূর্ণাঙ্গ বা clinical production app নয়। বাস্তব রোগীর তথ্য ব্যবহারের আগে নিরাপত্তা, privacy, OTP, admin authorization, audit, backup এবং clinical review সম্পূর্ণ করতে হবে।

## Supabase সংযোগ
1. `app.js` খুলুন।
2. `SUPABASE_URL`-এ Supabase Project URL বসান।
3. `SUPABASE_ANON_KEY`-এ Publishable key অথবা পুরোনো `anon public` key বসান। `service_role` key কখনো এখানে বসাবেন না।
4. HTTPS hosting-এ ফাইলগুলো deploy করুন।

## গুরুত্বপূর্ণ
- Auth phone/password ব্যবহার করে; OTP UI/verification flow এখনো সম্পূর্ণ নয়। Supabase phone provider/SMS configuration আলাদা করে করতে হবে।
- `patients` ও `health_records` টেবিলের কলাম আগের SQL schema-র সঙ্গে মিলিয়ে তৈরি করা হয়েছে।
- এই starter-এ পূর্ণ admin dashboard, ban enforcement, account deletion, file upload, education library, dynamic modules, MFA বা backup automation নেই।
- রোগীর বাস্তব/সংবেদনশীল তথ্য এখনই ব্যবহার করবেন না।
