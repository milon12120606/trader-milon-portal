
const API = '/api';
const app = document.getElementById('app');

const state = {
  view: 'home',
  config: null,
  role: 'guest',
  member: null,
  payments: [],
  overview: null,
  adminTab: 'requests',
  notice: ''
};

document.getElementById('year').textContent = new Date().getFullYear();

const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const money = n => '৳' + Number(n || 0).toLocaleString('en-BD', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const date = v => v
  ? new Date(v).toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
      timeStyle: 'short'
    }) + ' (বাংলাদেশ সময়)'
  : '—';

const plan = v => v === 'fixed_30'
  ? '৳৫,০০০ • ৩০ দিন'
  : 'Net Profit-এর ৩০%';

function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3600);
}

async function api(action, data = {}) {
  const response = await fetch(API, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data })
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('Server থেকে সঠিক response পাওয়া যায়নি।');
  }

  if (!response.ok || !result.ok) {
    throw new Error(result.error || 'কাজটি সম্পন্ন হয়নি।');
  }

  return result;
}

function btn(label, action, cls = 'btn btn-ghost', extra = '') {
  return `<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
}

function sectionTitle(title, subtitle = '') {
  return `<div class="section-heading"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div></div>`;
}

function input(name, label, placeholder = '', type = 'text', extra = '') {
  return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" placeholder="${placeholder}" ${extra}></div>`;
}

function statusPill(v) {
  const label = ({
    new: 'নতুন',
    read: 'পড়া হয়েছে',
    closed: 'বন্ধ',
    pending: 'যাচাই অপেক্ষায়',
    verified: 'DONE',
    approved: 'অনুমোদিত',
    rejected: 'Reject',
    expired: 'EXPIRED',
    active: 'Active',
    suspended: 'বন্ধ'
  })[v] || v;

  const c = ['verified', 'approved', 'active', 'read'].includes(v)
    ? 'green'
    : ['rejected', 'expired', 'suspended', 'closed'].includes(v)
      ? 'red'
      : 'gold';

  return `<span class="pill ${c}">${esc(label)}</span>`;
}

function homeView() {
  const c = state.config || {
    fixedPrice: 5000,
    bkashNumber: '01943923306',
    whatsappNumber: '01943923306',
    telegramUsername: 'MilonVaiOfficial'
  };

  return `
  <section class="hero">
    <div>
      <div class="eyebrow">SECURE MONEY MANAGEMENT ACCESS</div>
      <h1>TRADER MILON</h1>
      <p>আপনার Money Management Sheet এখন সদস্যভিত্তিক নিরাপদ Access দিয়ে ব্যবহার করুন। আবেদন, পেমেন্ট যাচাই এবং Admin-এর সঙ্গে যোগাযোগ—সব এক জায়গায়।</p>

      <div class="hero-actions">
        ${btn('Member Login', 'member-login', 'btn btn-primary')}
        ${btn('Admin Panel', 'admin-login', 'btn btn-ghost')}
      </div>

      <p class="small" style="margin-top:15px">
        Telegram:
        <a href="https://t.me/${esc(c.telegramUsername)}" target="_blank" rel="noopener">@${esc(c.telegramUsername)}</a>
        &nbsp; • &nbsp;
        WhatsApp:
        <a href="https://wa.me/${esc(String(c.whatsappNumber || '01943923306').replace(/\D/g, '').replace(/^0/, '880'))}" target="_blank" rel="noopener">${esc(c.whatsappNumber || '01943923306')}</a>
      </p>
    </div>

    <div class="hero-stat">
      <div class="stat-card"><span>৩০ দিনের প্যাকেজ</span><strong>${money(c.fixedPrice)}</strong></div>
      <div class="stat-card"><span>Profit Share Offer</span><strong>৩০%</strong></div>
      <div class="stat-card"><span>Access Duration</span><strong>৩০ দিন</strong></div>
      <div class="stat-card"><span>Admin যোগাযোগ</span><strong>Inbox</strong></div>
    </div>
  </section>

  ${sectionTitle('Access Offer বেছে নিন', 'আবেদন পাঠানোর পর Admin যাচাই করে Username ও Password দেবেন।')}

  <div class="grid">
    <article class="card plan-card">
      <span class="pill gold">OFFER 01</span>
      <h3>৩০ দিনের Fixed Package</h3>
      <div class="price">${money(c.fixedPrice)}</div>
      <p class="price-sub">একবার পেমেন্ট করলে Admin যাচাই ও অনুমোদনের পর ৩০ দিনের Access চালু হবে।</p>
      <ul class="features">
        <li>৩০ দিনের Member Access</li>
        <li>ব্যক্তিগত Username ও Password</li>
        <li>Access শেষ হলে পুনরায় প্যাকেজ নেওয়া যাবে</li>
      </ul>
      ${btn('৳৫,০০০ প্যাকেজ নিন', 'apply-fixed', 'btn btn-primary')}
    </article>

    <article class="card plan-card">
      <span class="pill">OFFER 02</span>
      <h3>মাসিক Profit Share</h3>
      <div class="price">Net Profit-এর ৩০%</div>
      <p class="price-sub">৩০ দিন ব্যবহার শেষে আপনার জানানো Net Profit-এর ৩০% Admin-কে দিতে হবে।</p>
      <ul class="features">
        <li>প্রাথমিক Fixed Fee নেই</li>
        <li>মাস শেষে Profit Report জমা দিতে হবে</li>
        <li>৩০% হিসাব সিস্টেম করে দেবে</li>
      </ul>
      ${btn('৩০% অফার নিন', 'apply-profit', 'btn btn-green')}
    </article>
  </div>

  <div class="notice">
    গুরুত্বপূর্ণ: bKash Transaction ID Admin নিজে যাচাই করবেন। Profit-এর পরিমাণ সদস্য নিজে জমা দেবেন; Broker/Trading Account API সংযোগ না থাকায় প্রকৃত লাভ স্বয়ংক্রিয়ভাবে যাচাই হয় না।
  </div>

  <section class="panel contact-panel">
    <div class="panel-top">
      <div>
        <h2>Admin-কে মেসেজ করুন</h2>
        <p class="small">সদস্য না হলেও প্রশ্ন বা অনুমতির প্রমাণ পাঠাতে পারবেন। মেসেজটি ব্যক্তিগত Admin Inbox-এ যাবে।</p>
      </div>
      <span class="pill">PRIVATE INBOX</span>
    </div>

    <form data-form="contact">
      <div class="form-grid">
        ${input('full_name', 'আপনার নাম', 'নাম লিখুন')}
        ${input('contact_number', 'মোবাইল / WhatsApp', '01XXXXXXXXX')}
        ${input('telegram_username', 'Telegram Username', '@username')}

        <div class="field full">
          <label>আপনার মেসেজ</label>
          <textarea name="message_text" maxlength="2000" required placeholder="আপনার কথা এখানে লিখুন..."></textarea>
        </div>

        <div class="field" style="position:absolute;left:-9999px" aria-hidden="true">
          <label>Website</label>
          <input name="website" tabindex="-1" autocomplete="off">
        </div>
      </div>

      <div class="form-actions">
        <button class="btn btn-primary" type="submit">Admin-কে মেসেজ পাঠান</button>
      </div>
    </form>
  </section>`;
}

function applyView(which) {
  const fixed = which === 'fixed_30';

  const c = state.config || {
    fixedPrice: 5000,
    bkashNumber: '01943923306'
  };

  return `
  <div class="login-wrap">
    <a class="back-link" href="#" data-action="home">← Home-এ ফিরে যান</a>

    <section class="panel">
      <div class="panel-top">
        <div>
          <span class="eyebrow">MEMBER ACCESS REQUEST</span>
          <h1 class="panel-title">${fixed ? 'Fixed Package আবেদন' : 'Profit Share আবেদন'}</h1>
          <p class="small">Admin অনুমতি ও আবেদন যাচাই করার পর Access দেওয়া হবে।</p>
        </div>
        <span class="pill ${fixed ? 'gold' : ''}">${fixed ? money(c.fixedPrice) : '৩০% Profit'}</span>
      </div>

      <form data-form="apply">
        <input type="hidden" name="plan_type" value="${which}">

        <div class="form-grid">
          ${input('full_name', 'আপনার পুরো নাম', 'নাম')}
          ${input('contact_number', 'মোবাইল নম্বর', '01XXXXXXXXX', 'tel')}
          ${input('telegram_username', 'Telegram Username (ঐচ্ছিক)', '@username')}

          <div class="field full">
            <label>Admin-এর অনুমতি / প্রমাণের বিবরণ</label>
            <textarea name="permission_proof" required minlength="5" placeholder="কে অনুমতি দিয়েছেন? Reference বা প্রমাণের বিবরণ লিখুন..."></textarea>
          </div>

          ${fixed ? `
            ${input('sender_number', 'যে bKash নম্বর থেকে পাঠিয়েছেন', '01XXXXXXXXX', 'tel')}
            ${input('transaction_id', 'bKash Transaction ID', 'Transaction ID')}
            ${input('paid_bdt', 'পাঠানো টাকার পরিমাণ', String(c.fixedPrice), 'number', `min="${c.fixedPrice}" step="0.01" required`)}
          ` : ''}
        </div>

        <div class="notice">
          ${fixed
            ? `bKash: <b>${esc(c.bkashNumber)}</b> — ঠিক ${money(c.fixedPrice)} পাঠিয়ে Transaction ID দিন।`
            : 'এই অফারের অনুমতি Admin যাচাই করবেন। ৩০ দিন শেষে আপনার Net Profit-এর ৩০% দিতে হবে।'}
        </div>

        <div class="form-actions">
          <button class="btn btn-primary" type="submit">আবেদন জমা দিন</button>
        </div>
      </form>
    </section>
  </div>`;
}

/* ADMIN + MEMBER LOGIN */
function loginView(admin = false) {
  return `
    <div class="login-wrap">
      <a class="back-link" href="#" data-action="home">
        ← Home-এ ফিরে যান
      </a>

      <section class="panel">
        <div class="panel-top">
          <div>
            <span class="eyebrow">
              ${admin ? 'PRIVATE ADMIN AREA' : 'MEMBER AREA'}
            </span>

            <h1 class="panel-title">
              ${admin ? 'Admin Secure Login' : 'Member Login'}
            </h1>

            <p class="small">
              ${admin
                ? 'Admin Mobile Number ও গোপন PIN দিয়ে প্রবেশ করুন।'
                : 'Admin-এর দেওয়া Username ও Password লিখুন।'}
            </p>
          </div>

          <span class="pill ${admin ? 'gold' : ''}">
            ${admin ? 'ADMIN ONLY' : 'MEMBER'}
          </span>
        </div>

        <form data-form="${admin ? 'admin-login' : 'member-login'}">
          <div class="form-grid">
            ${
              admin
                ? `
                  <div class="field">
                    <label>Admin Mobile Number</label>
                    <input
                      name="phone"
                      type="tel"
                      value="01943923306"
                      required
                      autocomplete="username"
                    >
                  </div>

                  <div class="field">
                    <label>Admin Secret PIN</label>
                    <input
                      name="otp"
                      type="password"
                      placeholder="৪ সংখ্যার গোপন PIN"
                      required
                      inputmode="numeric"
                      pattern="[0-9]{4}"
                      maxlength="4"
                      minlength="4"
                      autocomplete="off"
                    >
                  </div>
                `
                : `
                  <div class="field">
                    <label>Username</label>
                    <input
                      name="username"
                      type="text"
                      placeholder="আপনার Username"
                      required
                      autocomplete="username"
                    >
                  </div>

                  <div class="field">
                    <label>Password</label>
                    <input
                      name="password"
                      type="password"
                      placeholder="Password"
                      required
                      autocomplete="current-password"
                    >
                  </div>
                `
            }
          </div>

          <div class="form-actions">
            <button class="btn btn-primary" type="submit">
              ${admin ? 'Admin Panel-এ প্রবেশ' : 'Login করুন'}
            </button>
          </div>
        </form>

        ${
          admin
            ? `
              <div class="notice">
                Admin-এর গোপন PIN নিরাপদে যাচাই করা হবে।
                <br>
                PIN কাউকে জানাবেন না।
              </div>
            `
            : `
              <p class="form-note">
                Username / Password না পেলে Home-এর Admin Message ফর্মে যোগাযোগ করুন।
              </p>
            `
        }
      </section>
    </div>
  `;
}

function memberView() {
  const m = state.member;
  const expired = m.expired;
  const p = m.member;

  const remain = Math.max(0, Math.ceil(
    (new Date(p.expires_at) - Date.now()) / 86400000
  ));

  let actionPanel = '';

  if (!expired) {
    actionPanel = `
      <section class="panel">
        <div class="panel-top">
          <div>
            <h2 class="panel-title">আপনার Money Management Sheet</h2>
            <p class="small">মেয়াদ থাকা পর্যন্ত Sheet খুলতে পারবেন। হিসাবের ডেটা Account অনুযায়ী সংরক্ষণ হবে।</p>
          </div>
          <span class="pill green">ACTIVE</span>
        </div>

        <div class="dashboard-grid">
          <div class="metric"><span>বাকি দিন</span><b>${remain}</b></div>
          <div class="metric"><span>Offer</span><b style="font-size:15px">${plan(p.plan_type)}</b></div>
          <div class="metric"><span>শুরু</span><b style="font-size:12px">${date(p.starts_at)}</b></div>
          <div class="metric"><span>শেষ</span><b style="font-size:12px">${date(p.expires_at)}</b></div>
        </div>

        <a class="btn btn-primary" href="/member/sheet" target="_blank" rel="noopener">Money Management Sheet খুলুন ↗</a>
      </section>`;
  } else if (p.plan_type === 'fixed_30') {
    actionPanel = `
      <section class="panel">
        <div class="panel-top">
          <div>
            <h2 class="panel-title">আপনার Access মেয়াদ শেষ</h2>
            <p class="small">পুনরায় ৩০ দিনের Access নিতে bKash Payment জমা দিন। Admin যাচাই করে চালু করবেন।</p>
          </div>
          <span class="pill red">EXPIRED</span>
        </div>

        <div class="notice">
          bKash নম্বর: <b>${esc(m.bkashNumber)}</b> • Amount: <b>${money(m.fixedPrice)}</b>
        </div>

        <form data-form="fixed-renew">
          <div class="form-grid">
            ${input('sender_number', 'Sender bKash Number', '01XXXXXXXXX', 'tel')}
            ${input('transaction_id', 'Transaction ID', 'Txn ID')}
            ${input('paid_bdt', 'টাকার পরিমাণ', String(m.fixedPrice), 'number', `min="${m.fixedPrice}" step="0.01" required`)}
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">Renewal Payment জমা দিন</button>
          </div>
        </form>
      </section>`;
  } else {
    const pending = (state.payments || []).some(x =>
      x.payment_type === 'profit_share' &&
      ['pending', 'verified'].includes(x.status)
    );

    actionPanel = `
      <section class="panel">
        <div class="panel-top">
          <div>
            <h2 class="panel-title">৩০ দিনের Access মেয়াদ শেষ</h2>
            <p class="small">এই মেয়াদের Net Profit লিখুন। সিস্টেম ৩০% Admin Fee হিসাব করবে।</p>
          </div>
          <span class="pill red">EXPIRED</span>
        </div>

        ${pending
          ? '<div class="notice success-note">এই মেয়াদের Profit Report ইতিমধ্যে জমা হয়েছে। Admin যাচাই করছেন।</div>'
          : `
            <div class="notice">bKash: <b>${esc(m.bkashNumber)}</b> • হিসাব: Net Profit × ৩০%</div>
            <form data-form="profit-report">
              <div class="form-grid">
                ${input('profit_bdt', 'এই মাসের Net Profit (BDT)', 'যেমন 10000', 'number', 'min="0" step="0.01" required')}
                ${input('fee_preview', 'Admin-এর ৩০% Fee', '৳0.00', 'text', 'readonly')}
                ${input('sender_number', 'যে bKash নম্বর থেকে পাঠিয়েছেন', '01XXXXXXXXX', 'tel')}
                ${input('transaction_id', 'Transaction ID', 'Txn ID')}
              </div>
              <div class="form-actions">
                <button class="btn btn-primary" type="submit">Profit Report ও Payment পাঠান</button>
              </div>
            </form>
          `}
      </section>`;
  }

  const payments = (state.payments || []).map(x => `
    <article class="item-card">
      <div class="item-head">
        <strong>${x.payment_type === 'profit_share' ? 'Profit Share Payment' : 'Fixed Package Renewal'}</strong>
        ${statusPill(x.status)}
      </div>
      <p>
        Amount: <b>${money(x.amount_bdt)}</b>
        ${x.reported_profit_bdt != null ? ` • Reported Profit: ${money(x.reported_profit_bdt)}` : ''}
      </p>
      <p>Txn ID: ${esc(x.transaction_id)} • Submitted: ${date(x.submitted_at)}</p>
      ${x.admin_note ? `<p>Admin Note: ${esc(x.admin_note)}</p>` : ''}
    </article>
  `).join('') || '<p class="small">এখনো কোনো Payment জমা নেই।</p>';

  return `
    <div class="panel">
      <div class="panel-top">
        <div>
          <span class="eyebrow">MEMBER DASHBOARD</span>
          <h1 class="panel-title">স্বাগতম, ${esc(p.full_name)}</h1>
          <p class="small">Username: <b>${esc(p.username)}</b> • Offer: ${plan(p.plan_type)}</p>
        </div>
        ${statusPill(expired ? 'expired' : 'active')}
      </div>
      ${actionPanel}
    </div>

    <div class="section-heading">
      <div>
        <h2>Payment History</h2>
        <p>তোমার জমা দেওয়া Payment ও Admin যাচাইয়ের অবস্থা।</p>
      </div>
    </div>

    <div class="stack">${payments}</div>
    <div class="form-actions">${btn('Logout', 'logout', 'btn btn-ghost')}</div>
  `;
}

function adminTabs() {
  const tabs = [
    ['requests', 'Access Applications'],
    ['payments', 'Payments'],
    ['messages', 'Admin Inbox'],
    ['members', 'Members'],
    ['settings', 'Settings'],
    ['logs', 'Activity']
  ];

  return `
    <div class="tabs">
      ${tabs.map(([id, label]) =>
        `<button class="tab ${state.adminTab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`
      ).join('')}
    </div>
  `;
}

function adminView() {
  const d = state.overview;

  if (!d) {
    return `
      <section class="panel">
        <div class="loader"></div>
        <p class="small">Admin data loading…</p>
      </section>
    `;
  }

  const reqs = d.requests.filter(x => x.status === 'pending');
  const pays = d.payments.filter(x => x.status === 'pending');
  const msgs = d.messages.filter(x => x.status === 'new');

  let content = '';

  if (state.adminTab === 'requests') {
    content = reqs.length
      ? `
        <div class="stack">
          ${reqs.map(r => `
            <article class="item-card">
              <div class="item-head">
                <strong>${esc(r.full_name)} • ${plan(r.plan_type)}</strong>
                ${statusPill(r.status)}
              </div>

              <p>Phone: ${esc(r.contact_number)} ${r.telegram_username ? `• Telegram: @${esc(r.telegram_username)}` : ''}</p>
              <p>Submitted: ${date(r.submitted_at)}</p>

              ${r.permission_proof ? `<p>Permission Proof: ${esc(r.permission_proof)}</p>` : ''}

              ${r.plan_type === 'fixed_30'
                ? `<p>bKash Sender: ${esc(r.sender_number)} • Amount: ${money(r.paid_bdt)} • Txn ID: <b>${esc(r.transaction_id)}</b></p>`
                : ''}

              <form data-form="approve-request" class="approve-form">
                <input type="hidden" name="request_id" value="${esc(r.id)}">

                <div class="form-grid">
                  ${input('username', 'নতুন Username', 'যেমন milonuser01', 'text', 'required minlength="4"')}
                  ${input('password', 'Temporary Password', 'কমপক্ষে ১০ অক্ষর', 'password', 'required minlength="10"')}
                </div>

                <p class="small">Approve করলে আজ থেকে ৩০ দিনের Access চালু হবে। Credentials একবার দেখাবে—ব্যক্তিগতভাবে সদস্যকে পাঠান।</p>

                <div class="form-actions">
                  <button class="btn btn-green" type="submit">Approve & Create Account</button>
                  ${btn('Reject', 'reject-request', 'btn btn-red', `data-id="${esc(r.id)}"`)}
                </div>
              </form>
            </article>
          `).join('')}
        </div>
      `
      : '<div class="notice success-note">কোনো Pending আবেদন নেই।</div>';
  } else if (state.adminTab === 'payments') {
    content = pays.length
      ? `
        <div class="stack">
          ${pays.map(p => `
            <article class="item-card">
              <div class="item-head">
                <strong>${esc(p.username)} • ${p.payment_type === 'profit_share' ? 'Profit Share' : 'Fixed Renewal'}</strong>
                ${statusPill(p.status)}
              </div>

              <p>
                Amount to verify: <b>${money(p.amount_bdt)}</b>
                ${p.reported_profit_bdt != null
                  ? ` • User-reported Net Profit: ${money(p.reported_profit_bdt)} • 30% fee: ${money(p.admin_fee_bdt)}`
                  : ''}
              </p>

              <p>Sender: ${esc(p.sender_number)} • Txn ID: <b>${esc(p.transaction_id)}</b></p>
              <p>Submitted: ${date(p.submitted_at)}</p>

              <div class="item-actions">
                ${btn('Verify / DONE', 'verify-payment', 'btn btn-green', `data-id="${esc(p.id)}"`)}
                ${btn('Reject', 'reject-payment', 'btn btn-red', `data-id="${esc(p.id)}"`)}
              </div>
            </article>
          `).join('')}
        </div>
      `
      : '<div class="notice success-note">কোনো Pending Payment নেই।</div>';
  } else if (state.adminTab === 'messages') {
    content = `
      <div class="stack">
        ${d.messages.length
          ? d.messages.map(m => `
            <article class="item-card">
              <div class="item-head">
                <strong>${esc(m.full_name)}</strong>
                ${statusPill(m.status)}
              </div>

              <p>${esc(m.message_text)}</p>

              <p>
                Mobile: ${esc(m.contact_number || '—')}
                • Telegram: ${m.telegram_username ? `@${esc(m.telegram_username)}` : '—'}
                • ${date(m.created_at)}
              </p>

              <div class="item-actions">
                ${m.contact_number
                  ? `<a class="btn btn-green" href="https://wa.me/${esc(String(m.contact_number).replace(/\D/g, '').replace(/^0/, '880'))}" target="_blank" rel="noopener">WhatsApp-এ উত্তর</a>`
                  : ''}

                ${m.telegram_username
                  ? `<a class="btn btn-cyan" href="https://t.me/${esc(m.telegram_username.replace(/^@/, ''))}" target="_blank" rel="noopener">Telegram-এ উত্তর</a>`
                  : ''}

                ${m.status === 'new' ? btn('Read', 'read-message', 'btn btn-ghost', `data-id="${esc(m.id)}"`) : ''}
                ${m.status !== 'closed' ? btn('Close', 'close-message', 'btn btn-red', `data-id="${esc(m.id)}"`) : ''}
              </div>
            </article>
          `).join('')
          : '<div class="notice">এখনো কোনো মেসেজ আসেনি।</div>'}
      </div>
    `;
  } else if (state.adminTab === 'members') {
    content = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Username</th>
              <th>Offer</th>
              <th>Expiry (BD)</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            ${d.members.map(m => `
              <tr>
                <td>${esc(m.full_name)}<br><span class="small">${esc(m.contact_number)}</span></td>
                <td>${esc(m.username)}</td>
                <td>${plan(m.plan_type)}</td>
                <td>${date(m.expires_at)}</td>
                <td>${statusPill(m.status)}</td>
                <td>
                  ${btn(
                    m.status === 'active' ? 'Suspend' : 'Activate',
                    'member-status',
                    m.status === 'active' ? 'btn btn-red btn-small' : 'btn btn-green btn-small',
                    `data-id="${esc(m.id)}" data-status="${m.status === 'active' ? 'suspended' : 'active'}"`
                  )}
                </td>
              </tr>
            `).join('') || '<tr><td colspan="6">No member yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.adminTab === 'settings') {
    const s = d.settings;

    content = `
      <form data-form="settings" class="panel">
        <div class="form-grid">
          ${input('fixed_package_bdt', 'Fixed Package Price (BDT)', s.fixed_package_bdt || '5000', 'number', `value="${esc(s.fixed_package_bdt || '5000')}" min="500" step="1" required`)}
          ${input('bkash_number', 'bKash নম্বর', s.bkash_number || '01943923306', 'tel', `value="${esc(s.bkash_number || '01943923306')}" required`)}
          ${input('whatsapp_number', 'WhatsApp নম্বর', s.whatsapp_number || '01943923306', 'tel', `value="${esc(s.whatsapp_number || '01943923306')}" required`)}
          ${input('telegram_username', 'Telegram Username', s.telegram_username || 'MilonVaiOfficial', 'text', `value="${esc(s.telegram_username || 'MilonVaiOfficial')}" required`)}
        </div>

        <div class="form-actions">
          <button class="btn btn-primary" type="submit">Settings Save</button>
        </div>

        <p class="small">Admin Phone ও PIN যাচাইয়ের সেটিং Cloudflare Worker-এ থাকে; এই Panel-এ secret দেখানো হবে না।</p>
      </form>
    `;
  } else if (state.adminTab === 'logs') {
    content = `
      <div class="stack">
        ${d.logs.map(l => `
          <article class="item-card">
            <div class="item-head">
              <strong>${esc(l.actor)} • ${esc(l.action)}</strong>
              <span class="small">${date(l.created_at)}</span>
            </div>
            <p>${esc(l.detail || '')}</p>
          </article>
        `).join('') || '<p class="small">No activity yet.</p>'}
      </div>
    `;
  }

  return `
    <section class="panel">
      <div class="panel-top">
        <div>
          <span class="eyebrow">PRIVATE ADMIN CONSOLE</span>
          <h1 class="panel-title">TRADER MILON Admin Panel</h1>
          <p class="small">শুধু Admin দেখতে পারবেন। ব্যবসায়িক রেকর্ড delete করার কোনো অপশন রাখা হয়নি।</p>
        </div>
        <span class="pill green">ADMIN AUTHORIZED</span>
      </div>

      <div class="dashboard-grid">
        <div class="metric"><span>Pending Applications</span><b>${reqs.length}</b></div>
        <div class="metric"><span>Pending Payments</span><b>${pays.length}</b></div>
        <div class="metric"><span>New Messages</span><b>${msgs.length}</b></div>
        <div class="metric"><span>Total Members</span><b>${d.members.length}</b></div>
      </div>

      <div class="form-actions">
        ${btn('Refresh', 'refresh-admin', 'btn btn-cyan')}
        ${btn('Logout', 'logout', 'btn btn-ghost')}
      </div>

      ${adminTabs()}
      <div>${content}</div>
    </section>
  `;
}

function render() {
  if (state.view === 'home') app.innerHTML = homeView();
  else if (state.view === 'apply-fixed') app.innerHTML = applyView('fixed_30');
  else if (state.view === 'apply-profit') app.innerHTML = applyView('profit_share');
  else if (state.view === 'admin-login') app.innerHTML = loginView(true);
  else if (state.view === 'member-login') app.innerHTML = loginView(false);
  else if (state.view === 'member') app.innerHTML = memberView();
  else if (state.view === 'admin') app.innerHTML = adminView();
}

async function loadConfig() {
  try {
    const r = await api('public_config');
    state.config = r.config;
  } catch (e) {
    console.warn(e.message);
    state.config = {
      fixedPrice: 5000,
      bkashNumber: '01943923306',
      whatsappNumber: '01943923306',
      telegramUsername: 'MilonVaiOfficial'
    };
  }
}

async function loadMe() {
  const r = await api('me');
  state.role = r.role;

  if (r.role === 'member') {
    state.member = {
      member: r.member,
      expired: r.member.expired,
      bkashNumber: r.member.bkashNumber,
      fixedPrice: r.member.fixedPrice,
      payments: r.payments
    };

    state.payments = r.payments || [];
    state.view = 'member';
  } else if (r.role === 'admin') {
    state.view = 'admin';
    await refreshAdmin(false);
  } else {
    state.view = 'home';
  }

  render();
}

async function refreshAdmin(showToast = true) {
  const r = await api('admin_overview');
  state.overview = r.data;
  render();

  if (showToast) toast('Admin data refresh হয়েছে।');
}

function formObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

document.addEventListener('click', async (event) => {
  const tab = event.target.closest('[data-tab]');

  if (tab) {
    state.adminTab = tab.dataset.tab;
    render();
    return;
  }

  const el = event.target.closest('[data-action]');

  if (!el) return;

  const action = el.dataset.action;

  try {
    if (action === 'home') {
      state.view = 'home';
      render();
    } else if (action === 'admin-login') {
      state.view = 'admin-login';
      render();
    } else if (action === 'member-login') {
      state.view = 'member-login';
      render();
    } else if (action === 'apply-fixed') {
      state.view = 'apply-fixed';
      render();
    } else if (action === 'apply-profit') {
      state.view = 'apply-profit';
      render();
    } else if (action === 'logout') {
      await api('logout');
      state.role = 'guest';
      state.member = null;
      state.overview = null;
      state.view = 'home';
      render();
      toast('Logout হয়েছে।');
    } else if (action === 'refresh-admin') {
      await refreshAdmin();
    } else if (action === 'reject-request') {
      if (!confirm('এই আবেদন Reject করবেন?')) return;

      await api('admin_reject_request', {
        request_id: el.dataset.id,
        note: 'Admin reviewed'
      });

      await refreshAdmin(false);
      toast('আবেদন Reject হয়েছে।');
    } else if (action === 'verify-payment' || action === 'reject-payment') {
      const decision = action === 'verify-payment' ? 'verified' : 'rejected';

      if (!confirm(
        decision === 'verified'
          ? 'bKash লেনদেন যাচাই হয়েছে? Verify করবেন?'
          : 'এই Payment Reject করবেন?'
      )) return;

      await api('admin_verify_payment', {
        payment_id: el.dataset.id,
        decision,
        note: decision === 'verified' ? 'DONE' : 'Admin rejected'
      });

      await refreshAdmin(false);
      toast(decision === 'verified' ? 'Payment DONE হয়েছে।' : 'Payment Reject হয়েছে।');
    } else if (action === 'read-message' || action === 'close-message') {
      const status = action === 'read-message' ? 'read' : 'closed';

      await api('admin_update_message', {
        message_id: el.dataset.id,
        status
      });

      await refreshAdmin(false);
      toast('Message status update হয়েছে।');
    } else if (action === 'member-status') {
      const status = el.dataset.status;

      if (!confirm(`Member account ${status === 'suspended' ? 'Suspend' : 'Activate'} করবেন?`)) return;

      await api('admin_update_member', {
        member_id: el.dataset.id,
        status
      });

      await refreshAdmin(false);
      toast('Member status update হয়েছে।');
    }
  } catch (error) {
    toast(error.message);
  }
});

app.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');

  if (!form) return;

  event.preventDefault();

  const kind = form.dataset.form;
  const data = formObject(form);
  const submit = form.querySelector('button[type="submit"]');

  if (submit) {
    submit.disabled = true;
    submit.dataset.old = submit.textContent;
    submit.textContent = 'অপেক্ষা করুন…';
  }

  try {
    if (kind === 'contact') {
      const r = await api('contact', data);
      form.reset();
      toast(r.message);
    } else if (kind === 'apply') {
      const r = await api('apply', data);
      state.view = 'home';
      render();
      toast(`আবেদন জমা হয়েছে। Request ID: ${r.requestId.slice(0, 8)}`);
    } else if (kind === 'admin-login') {
      const r = await api('admin_login', data);
      state.role = 'admin';
      state.view = 'admin';
      state.adminTab = 'requests';
      await refreshAdmin(false);
      toast(r.message);
    } else if (kind === 'member-login') {
      await api('member_login', data);
      await loadMe();
      toast('Member Login সফল হয়েছে।');
    } else if (kind === 'approve-request') {
      const r = await api('admin_approve_request', data);
      await refreshAdmin(false);

      alert(
        `${r.message}\n\nUsername: ${r.credentials.username}\nPassword: ${r.credentials.password}\nExpiry: ${date(r.credentials.expiresAt)}\n\nএই Password সদস্যকে নিরাপদে দিন।`
      );
    } else if (kind === 'profit-report') {
      const r = await api('member_submit_profit', data);
      await loadMe();
      toast(r.message);
    } else if (kind === 'fixed-renew') {
      const r = await api('member_fixed_renewal', data);
      await loadMe();
      toast(r.message);
    } else if (kind === 'settings') {
      const r = await api('admin_update_settings', data);
      await refreshAdmin(false);
      toast(r.message);
    }
  } catch (error) {
    toast(error.message);

    if (submit) {
      submit.disabled = false;
      submit.textContent = submit.dataset.old || 'Submit';
    }
  }
});

app.addEventListener('input', (event) => {
  if (event.target.name === 'profit_bdt') {
    const form = event.target.closest('form');
    const output = form?.querySelector('[name="fee_preview"]');

    if (output) {
      output.value = money(Math.max(0, Number(event.target.value) || 0) * 0.3);
    }
  }
});

(async function init() {
  document.getElementById('year').textContent = new Date().getFullYear();

  await loadConfig();

  try {
    await loadMe();
  } catch (error) {
    console.warn(error.message);
    state.view = 'home';
    render();
  }
})();
