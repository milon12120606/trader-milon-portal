# TRADER MILON — GitHub + Cloudflare Workers + Supabase (Free starter)

এই সংস্করণটি **Netlify ব্যবহার করে না**। GitHub Private Repository-তে কোড থাকবে, Cloudflare Workers + Static Assets দিয়ে ওয়েবসাইট ও API চলবে, এবং Supabase Postgres-এ সদস্য, আবেদন, পেমেন্ট, মেসেজ ও MM Sheet-এর ডেটা থাকবে। Custom domain কিনতে হবে না; Cloudflare-এর `workers.dev` ঠিকানা ব্যবহার করা যাবে।

## কী কী আছে

- Home page: Admin Panel, Member Login, দুটি Offer এবং Admin-কে Message form।
- Fixed Offer: **৳৫,০০০ / ৩০ দিন**। Profit Share Offer: ৩০ দিনের Net Profit-এর ৩০%।
- আবেদন: নাম, মোবাইল, Telegram username (ঐচ্ছিক), Admin অনুমতি/রেফারেন্সের প্রমাণ; Fixed Offer-এর জন্য Sender Number, Transaction ID ও পেমেন্টের পরিমাণ।
- Admin আবেদন যাচাই করে Member Username ও Password তৈরি করেন। অনুমোদনের সময় থেকে ৩০ দিন Access চলে।
- Admin Panel: Applications, Payments, Admin Inbox, Members, Settings ও Activity Log।
- Admin Login: নির্দিষ্ট Admin phone + ৬ সংখ্যার TOTP code; code প্রতি ৬০ সেকেন্ডে বদলায়। Login session সর্বোচ্চ ১২ ঘণ্টা।
- Member Login username/password দিয়ে Supabase Auth যাচাই করে; username-এর জন্য একটি synthetic `.invalid` email Supabase Auth-এ ব্যবহৃত হয়, কোনো email পাঠানো হয় না। Member-এর password hash Supabase Auth-এ থাকে, portal-এর public table-এ নয়।
- Member Login-এর পর মেয়াদ দেখা যায়। মেয়াদ ঠিক থাকলে `/member/sheet` থেকে MM Sheet দেওয়া হয়; মেয়াদ শেষ হলে backend Sheet দিতে অস্বীকার করে।
- MM Sheet-এর currency, capital, win/loss ও settings Supabase `mm_states`-এ সদস্যভিত্তিক সেভ হয়।
- bKash payment স্বয়ংক্রিয়ভাবে verify হয় না। Admin bKash app/statement-এ Txn ID দেখে হাতে Verify/DONE করবেন। Profit Share সদস্যের দেওয়া Net Profit থেকে ৩০% গণনা করে; এটি ব্রোকারের প্রকৃত লাভ স্বয়ংক্রিয়ভাবে যাচাই করে না।
- Database table-গুলোতে RLS চালু; browser থেকে `anon`/`authenticated` role দিয়ে table access দেওয়া হয়নি। Supabase service role key শুধু Cloudflare Worker-এর private secret-এ থাকবে।

## Free Plan সীমা — আগে জেনে নিন

- **Cloudflare Workers Free:** Worker invocation-এর ১০০,০০০ request/day সীমা এবং ১০ ms CPU-time limit আছে। Worker-এর মাধ্যমে যাওয়া API request এই সীমায় গণনা হবে। Static asset serving-এর billing/request আলাদা: static assets free এবং unlimited, তবে API ও private Sheet endpoint Worker চালায়। সীমা ছুঁলে API request 429/ব্যর্থ হতে পারে। অফিসিয়াল তথ্য: https://developers.cloudflare.com/workers/platform/limits/ এবং https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- **Supabase Free:** প্রতি project-এ ৫০০ MB database, ৫ GB egress; automatic backup নেই। এক সপ্তাহ খুব কম activity থাকলে project pause হতে পারে। নিয়মিত database export নিজে নিরাপদ জায়গায় রাখুন। অফিসিয়াল তথ্য: https://supabase.com/pricing/ এবং https://supabase.com/docs/guides/platform/free-project-pausing
- Free plan-এ কোনো service চিরকাল বিনা নোটিশে চালু থাকবে বা ডেটা কখনো হারাবে না—এমন নিশ্চয়তা নেই। Production সদস্য/পেমেন্ট নেওয়ার আগে backup export ও restore পরীক্ষা করুন।

---

# Windows কম্পিউটারে সেটআপ

## ধাপ ১ — GitHub-এ Private Repository

1. GitHub account-এ `trader-milon-portal` নামে একটি repository তৈরি করুন। Visibility অবশ্যই **Private** রাখুন।
2. এই ZIP Extract করুন। Extract করা `Trader_Milon_Cloudflare` folder-এর ভেতরের সব ফাইল ও folder repository-র root-এ upload/commit করুন। ZIP ফাইলটিকেই repository-তে upload করবেন না।
3. Root-এ `wrangler.toml`, `package.json`, `worker/`, `site/`, `supabase/`, `scripts/` দেখা উচিত।
4. `.dev.vars`, `.env`, `node_modules/` বা কোনো real key/secret GitHub-এ upload করবেন না।

## ধাপ ২ — Supabase Free Database

1. https://supabase.com/dashboard খুলে Free project তৈরি করুন; Project name `trader-milon` দিতে পারেন।
2. Project Region হিসেবে Singapore পাওয়া গেলে কাছাকাছি Region বেছে নিন। Database password নিজের কাছে রাখুন।
3. বাম পাশে **SQL Editor** খুলুন। এই project-এর `supabase/schema.sql` ফাইলের সম্পূর্ণ লেখা paste করে **Run** চাপুন।
4. Table Editor-এ `app_settings`, `members`, `access_requests`, `payments`, `contact_messages`, `mm_states`, `sessions`, `audit_logs`, `auth_attempts` টেবিল তৈরি হয়েছে কি না দেখুন।
5. Project Settings → API (বা API Keys) থেকে Project URL, `anon`/publishable key এবং Legacy `service_role` key সংগ্রহ করুন। `anon`/publishable key Auth password login-এর জন্য; `service_role` শুধু Worker-এর server-side database/Auth admin call-এ লাগবে। কোনো key আমাকে বা অন্য কাউকে পাঠাবেন না।

## ধাপ ৩ — Admin-এর rotating code secret

1. ZIP Extract করা project folder-এর মধ্যে Windows File Explorer-এর address bar-এ `cmd` লিখে Enter চাপুন।
2. Node.js LTS না থাকলে https://nodejs.org/ থেকে install করুন।
3. Command Prompt-এ চালান:

```bash
npm run make-totp-secret
```

4. একটি Base32 secret ও `otpauth://...period=60` URI দেখাবে। Secret কাউকে পাঠাবেন না; নিজের কাছে private রাখুন। Aegis বা 60-second period সমর্থনকারী authenticator app-এ Manual Entry করুন: TOTP, SHA1, 6 digits, 60 seconds period।
5. Authenticator-এর ৬ সংখ্যার code-ই Admin Login-এ লাগবে। চাইলে নিজ কম্পিউটার থেকে code দেখতে:

```powershell
$env:ADMIN_TOTP_SECRET="নিজের_Base32_Secret"
npm run make-admin-code
```

৬০ সেকেন্ডের মধ্যে code ব্যবহার করবেন।

## ধাপ ৪ — Cloudflare Worker-কে GitHub-এর সঙ্গে যুক্ত করা

1. https://dash.cloudflare.com/ এ free account তৈরি/লগইন করুন। কোনো paid plan নির্বাচন করবেন না।
2. Dashboard → **Workers & Pages** → **Create application** → **GitHub** নির্বাচন করুন। GitHub authorization দিন এবং Private `trader-milon-portal` repository বেছে নিন।
3. Project/Worker name `trader-milon-portal` রাখুন। Repository root directory ব্যবহার করুন (অর্থাৎ Root directory ফাঁকা বা `/`)।
4. Build command ফাঁকা রাখুন। Deploy command `npx wrangler deploy` রাখুন। `package.json`-এ Wrangler dependency আছে, তাই Workers Builds সেটি install করবে।
5. Save and Deploy করুন। প্রথম deploy-এর পরে Cloudflare `workers.dev` address দেখাবে। Cloudflare Git integration-এ GitHub-এর নতুন commit push করলে আবার স্বয়ংক্রিয় deploy হবে।
6. Worker name অবশ্যই `wrangler.toml`-এর `name = "trader-milon-portal"`-এর সঙ্গে মিলবে। Cloudflare Workers Builds guide: https://developers.cloudflare.com/workers/ci-cd/builds/

## ধাপ ৫ — Cloudflare-এ environment variables / secrets

Cloudflare Dashboard → Workers & Pages → `trader-milon-portal` → Settings → Variables and Secrets-এ গিয়ে নিচেরগুলি বসান।

| নাম | ধরন | কী বসাবেন |
|---|---|---|
| `SUPABASE_URL` | Variable | Supabase Project URL |
| `SUPABASE_ANON_KEY` | Variable | Supabase anon/publishable key (Auth password login-এর জন্য) |
| `ADMIN_PHONE` | Variable | `+8801943923306` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Supabase-এর server-side service role key |
| `ADMIN_TOTP_SECRET` | Secret | ধাপ ৩-এ বানানো Base32 secret |

Secret value কোড, GitHub, README, screenshot বা chat-এ লিখবেন না। Variables save করার পরে Worker-কে Deploy/Retry Build করুন। Cloudflare Secret guide: https://developers.cloudflare.com/workers/configuration/secrets/

## ধাপ ৬ — পরীক্ষা

1. Cloudflare দেওয়া `https://trader-milon-portal.<your-subdomain>.workers.dev` ঠিকানা খুলুন।
2. Home page এলে Supabase URL এবং service role secret ঠিকমতো বসেছে কি না যাচাই করুন; ভুল হলে API response-এ database/config error দেখা যাবে।
3. নিজে একটি test Apply পাঠান। Admin Panel-এ phone `01943923306` এবং authenticator-এর ৬ digit code দিন।
4. Applications থেকে Username ও কমপক্ষে ১০ অক্ষরের Password দিয়ে Approve করুন। Credentials একবার alert-এ দেখাবে; নিরাপদে সংরক্ষণ করুন এবং সদস্যকে ব্যক্তিগতভাবে দিন।
5. Logout করে Member Login করুন। Sheet খুলুন, test Pair name/W/L পরিবর্তন করুন; পরে আবার ঢুকে data ফিরে আসে কি না দেখুন।
6. bKash payment, Admin Inbox, Read/Close, Suspend/Activate, ৩০ দিনের expiry এবং renewal/profit-share flow test করুন। Test শেষ না করে বাস্তব টাকা/সদস্য নেবেন না।

---

## Default payment/contact settings

- bKash: `01943923306`
- WhatsApp: `01943923306` (link: `https://wa.me/8801943923306`)
- Telegram: `@MilonVaiOfficial` (link: `https://t.me/MilonVaiOfficial`)
- Fixed Package: `৳৫,০০০ / ৩০ দিন`

Admin Panel → Settings থেকে price, bKash, WhatsApp ও Telegram বদলানো যাবে। Admin phone ও TOTP Secret Cloudflare Worker Variables/Secrets-এ থাকে।

## নিরাপত্তা ও Backup

- `SUPABASE_SERVICE_ROLE_KEY` এবং `ADMIN_TOTP_SECRET` কখনো public JavaScript বা GitHub repository-তে রাখবেন না। `SUPABASE_ANON_KEY` public key হলেও Worker-এর environment variable হিসেবে রাখা হয়েছে।
- Backend-only service role key Supabase RLS bypass করতে পারে; তাই Worker-এর সব API route-এ role/session check রাখা হয়েছে।
- Member password Supabase Auth-এ securely hash ও verify হয়; public `members` table-এ raw password বা password hash রাখা হয় না। Session token HttpOnly/Secure/SameSite cookie-তে থাকে এবং DB-তে token hash রাখা হয়।
- Admin phone + TOTP secret দুটোই প্রয়োজন। TOTP secret হারালে code তৈরি করা যাবে না; সেটি private backup করুন।
- Supabase Free-তে automatic backup নেই। নিয়মিত Supabase CLI `db dump` বা dashboard export দিয়ে backup নিয়ে নিজের কম্পিউটারে নিরাপদ স্থানে রাখুন; মাঝে মাঝে restore test করুন।
- এই পোর্টাল bKash payment auto-verify করে না। সদস্য Profit লিখে পাঠায়; প্রকৃত profit source/broker API যুক্ত নেই। Admin manual verification করবেন।

## Project structure

- `site/` — public HTML/CSS/JS static UI
- `worker/index.mjs` — Cloudflare Worker router + static asset binding
- `worker/api.mjs` — login, membership, payments, Admin Inbox ও settings API
- `worker/lib.mjs` — Supabase REST/Auth, cookie sessions, TOTP ও validation
- `worker/sheet.mjs` — মেয়াদ যাচাই করে private MM Sheet দেয় এবং cloud sync করে
- `worker/mm-sheet-template.mjs` — Worker-এর ভিতরে bundle করা private sheet HTML; static URL দিয়ে সরাসরি পাওয়া যায় না
- `supabase/schema.sql` — RLS-সুরক্ষিত tables ও default settings
- `scripts/` — private Admin TOTP secret/code তৈরির local helper
