
import { createLib } from './lib.mjs';

const FIXED_DEFAULT = '5000';

function isoNow() {
  return new Date().toISOString();
}

function expiryFromNow(days = 30) {
  return new Date(Date.now() + days * 86400000).toISOString();
}

function isExpired(member) {
  return !member || new Date(member.expires_at).getTime() <= Date.now();
}

function validPlan(plan) {
  return plan === 'fixed_30' || plan === 'profit_share';
}

export async function handleApi(request, env) {
  const {
    audit,
    cleanText,
    countRecentFailures,
    createSession,
    db,
    getAuth,
    getClientIp,
    createOrUpdateAuthUser,
    getSettingMap,
    insertRow,
    json,
    normalizePhone,
    normaliseUsername,
    patchRows,
    recordAttempt,
    requireRole,
    safeMember,
    selectRows,
    sessionCookie,
    verifyMemberPassword,
    validMmState,
    revokeSession
  } = createLib(env);

  const ADMIN_PHONE = normalizePhone(
    env.ADMIN_PHONE || '+8801943923306'
  );

  function fail(message, status = 400) {
    return json({ ok: false, error: message }, status);
  }

  async function settings() {
    const rows = await selectRows('app_settings', {
      select: 'setting_key,setting_value'
    });

    return getSettingMap(rows);
  }

  async function mustAdmin(request) {
    return await requireRole(request, 'admin');
  }

  async function mustMember(request) {
    return await requireRole(request, 'member');
  }

  if (request.method !== 'POST') {
    return fail('শুধু POST অনুরোধ গ্রহণ করা হয়।', 405);
  }

  const origin = request.headers.get('origin');
  const host = request.headers.get('host');

  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return fail('Cross-site request blocked.', 403);
      }
    } catch {
      return fail('Invalid request origin.', 403);
    }
  }

  try {
    const body = await request.json().catch(() => ({}));
    const action = cleanText(body.action, 60);

    // PUBLIC CONFIG
    if (action === 'public_config') {
      const s = await settings();

      return json({
        ok: true,
        config: {
          appName: s.app_name || 'TRADER MILON',
          fixedPrice: Number(s.fixed_package_bdt || FIXED_DEFAULT),
          bkashNumber: s.bkash_number || '01943923306',
          whatsappNumber: s.whatsapp_number || '01943923306',
          telegramUsername: s.telegram_username || 'MilonVaiOfficial'
        }
      });
    }

    // CONTACT MESSAGE
    if (action === 'contact') {
      if (cleanText(body.website, 200)) {
        return json({
          ok: true,
          message: 'মেসেজ জমা হয়েছে।'
        });
      }

      const ip = await getClientIp(request);
      const recent = await selectRows('contact_messages', {
        select: 'id',
        ip_hash: `eq.${ip}`,
        created_at: `gt.${new Date(Date.now() - 60 * 1000).toISOString()}`
      }).catch(() => []);

      if (recent.length) {
        return fail('এক মিনিট পর আবার মেসেজ পাঠান।', 429);
      }

      const name = cleanText(body.full_name, 120);
      const phone = cleanText(body.contact_number, 40);
      const telegram = cleanText(body.telegram_username, 40).replace(/^@+/, '');
      const message = cleanText(body.message_text, 2000);

      if (name.length < 2 || message.length < 3) {
        return fail('নাম ও মেসেজ সঠিকভাবে লিখুন।');
      }

      if (!phone && !telegram) {
        return fail('যোগাযোগের জন্য মোবাইল অথবা Telegram username দিন।');
      }

      await insertRow('contact_messages', {
        full_name: name,
        contact_number: phone || null,
        telegram_username: telegram || null,
        message_text: message,
        status: 'new',
        ip_hash: ip
      });

      return json({
        ok: true,
        message: 'তোমার মেসেজ Admin-এর Inbox-এ পাঠানো হয়েছে।'
      });
    }

    // APPLY FOR MEMBERSHIP
    if (action === 'apply') {
      const s = await settings();
      const plan = cleanText(body.plan_type, 20);

      if (!validPlan(plan)) {
        return fail('সঠিক অফার নির্বাচন করুন।');
      }

      const name = cleanText(body.full_name, 120);
      const phone = cleanText(body.contact_number, 40);
      const telegram = cleanText(body.telegram_username, 40).replace(/^@+/, '');
      const proof = cleanText(body.permission_proof, 1000);
      const sender = cleanText(body.sender_number, 40);
      const txn = cleanText(body.transaction_id, 100);
      const paid = Number(body.paid_bdt);

      if (name.length < 2 || phone.length < 8) {
        return fail('নাম ও মোবাইল নম্বর দিন।');
      }

      if (proof.length < 5) {
        return fail('Admin-এর অনুমতি/রেফারেন্সের প্রমাণের বিবরণ লিখুন।');
      }

      let paidBdt = null;

      if (plan === 'fixed_30') {
        const price = Number(s.fixed_package_bdt || FIXED_DEFAULT);

        if (
          !sender ||
          !txn ||
          !Number.isFinite(paid) ||
          Math.abs(paid - price) > 0.01
        ) {
          return fail(
            `৳${price.toFixed(0)} পাঠিয়ে Sender Number, Transaction ID ও সঠিক Amount দিন।`
          );
        }

        paidBdt = price;
      }

      const recent = await selectRows('access_requests', {
        select: 'id',
        contact_number: `eq.${phone}`,
        status: 'eq.pending',
        limit: '1'
      });

      if (recent.length) {
        return fail(
          'এই নম্বর দিয়ে একটি আবেদন আগে থেকেই যাচাইয়ের অপেক্ষায় আছে।'
        );
      }

      const row = await insertRow('access_requests', {
        full_name: name,
        contact_number: phone,
        telegram_username: telegram || null,
        plan_type: plan,
        permission_proof: proof,
        sender_number: sender || null,
        transaction_id: txn || null,
        paid_bdt: paidBdt,
        status: 'pending'
      });

      return json({
        ok: true,
        requestId: row.id,
        message: 'আবেদন Admin-এর কাছে পাঠানো হয়েছে। যাচাই শেষে Admin Username ও Password দেবেন।'
      });
    }

    // ADMIN LOGIN
    if (action === 'admin_login') {
      const phone = normalizePhone(body.phone);
      const attemptKey = `admin:${await getClientIp(request)}`;

      if (await countRecentFailures(attemptKey) >= 8) {
        return fail(
          'অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পরে চেষ্টা করুন।',
          429
        );
      }

      const configuredPin = String(env.ADMIN_LOGIN_PIN || '');
      const submittedPin = String(body.otp ?? '');

      let pinDiff = 0;

      for (let i = 0; i < 4; i++) {
        pinDiff |=
          (configuredPin.charCodeAt(i) || 0) ^
          (submittedPin.charCodeAt(i) || 0);
      }

      const pinOk =
        /^\d{4}$/.test(configuredPin) &&
        /^\d{4}$/.test(submittedPin) &&
        pinDiff === 0;

      const ok =
        !!ADMIN_PHONE &&
        phone === ADMIN_PHONE &&
        pinOk;

      await recordAttempt(attemptKey, ok);

      if (!ok) {
        return fail('Admin নম্বর অথবা PIN ভুল।', 401);
      }

      const session = await createSession('admin');

      await audit('ADMIN', 'LOGIN', 'Admin secure login');

      return json({
        ok: true,
        role: 'admin',
        message: 'Admin Panel-এ প্রবেশ করা হয়েছে।'
      }, 200, {
        'Set-Cookie': sessionCookie(session.token)
      });
    }

    // MEMBER LOGIN
    if (action === 'member_login') {
      const username = normaliseUsername(body.username);
      const password = String(body.password || '');
      const attemptKey = `member:${await getClientIp(request)}:${username}`;

      if (await countRecentFailures(attemptKey) >= 8) {
        return fail(
          'অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পরে চেষ্টা করুন।',
          429
        );
      }

      const rows = username
        ? await selectRows('members', {
            select: 'id,auth_user_id,full_name,contact_number,telegram_username,username,plan_type,status,starts_at,expires_at,created_at',
            username: `eq.${username}`,
            limit: '1'
          })
        : [];

      const member = rows[0];

      const authUser =
        member?.status === 'active' && member?.auth_user_id
          ? await verifyMemberPassword(username, password)
          : null;

      const ok =
        !!member &&
        member.status === 'active' &&
        !!authUser &&
        authUser.id === member.auth_user_id;

      await recordAttempt(attemptKey, ok);

      if (!ok) {
        return fail(
          'Username অথবা Password ভুল, অথবা অ্যাকাউন্ট বন্ধ আছে।',
          401
        );
      }

      const session = await createSession('member', member.id);

      await audit(`MEMBER:${member.username}`, 'LOGIN', 'Member login');

      return json({
        ok: true,
        role: 'member',
        message: 'Login সফল হয়েছে।'
      }, 200, {
        'Set-Cookie': sessionCookie(session.token)
      });
    }

    // LOGOUT
    if (action === 'logout') {
      const auth = await getAuth(request);

      await revokeSession(request).catch(() => null);

      if (auth?.role === 'admin') {
        await audit('ADMIN', 'LOGOUT', 'Admin logout');
      }

      return json({ ok: true }, 200, {
        'Set-Cookie': sessionCookie('', 0)
      });
    }

    // CURRENT USER
    if (action === 'me') {
      const auth = await getAuth(request);

      if (!auth) {
        return json({ ok: true, role: 'guest' });
      }

      if (auth.role === 'admin') {
        return json({ ok: true, role: 'admin' });
      }

      const s = await settings();

      const payments = await selectRows('payments', {
        select: 'id,payment_type,amount_bdt,reported_profit_bdt,admin_fee_bdt,status,transaction_id,submitted_at,reviewed_at,admin_note',
        member_id: `eq.${auth.member_id}`,
        order: 'submitted_at.desc',
        limit: '20'
      });

      return json({
        ok: true,
        role: 'member',
        member: {
          ...safeMember(auth.member),
          expired: isExpired(auth.member),
          fixedPrice: Number(s.fixed_package_bdt || FIXED_DEFAULT),
          bkashNumber: s.bkash_number || '01943923306',
          whatsappNumber: s.whatsapp_number || '01943923306',
          telegramUsername: s.telegram_username || 'MilonVaiOfficial'
        },
        payments
      });
    }

    // FIXED PACKAGE RENEWAL
    if (action === 'member_fixed_renewal') {
      const auth = await mustMember(request);

      if (!isExpired(auth.member)) {
        return fail(
          'বর্তমান Access শেষ হওয়ার পর নতুন Fixed Package জমা দিতে পারবেন।'
        );
      }

      if (auth.member.plan_type !== 'fixed_30') {
        return fail('এই account-এর offer Profit Share।');
      }

      const s = await settings();
      const price = Number(s.fixed_package_bdt || FIXED_DEFAULT);
      const sender = cleanText(body.sender_number, 40);
      const txn = cleanText(body.transaction_id, 100);
      const amount = Number(body.paid_bdt);

      if (!sender || !txn || Math.abs(amount - price) > 0.01) {
        return fail(
          `৳${price.toFixed(0)} payment information সঠিকভাবে দিন।`
        );
      }

      await insertRow('payments', {
        member_id: auth.member_id,
        payment_type: 'fixed_30',
        amount_bdt: price,
        sender_number: sender,
        transaction_id: txn,
        status: 'pending'
      });

      await audit(
        `MEMBER:${auth.member.username}`,
        'FIXED_RENEWAL',
        `Submitted fixed renewal payment ${txn}`
      );

      return json({
        ok: true,
        message: 'Renewal payment জমা হয়েছে। Admin যাচাই করে নতুন ৩০ দিনের Access চালু করবেন।'
      });
    }

    // PROFIT SHARE REPORT
    if (action === 'member_submit_profit') {
      const auth = await mustMember(request);

      if (!isExpired(auth.member)) {
        return fail(
          '৩০ দিনের মেয়াদ শেষ হওয়ার পর Net Profit Report জমা দিতে পারবেন।'
        );
      }

      if (auth.member.plan_type !== 'profit_share') {
        return fail(
          'এই সুবিধা শুধু Profit Share offer-এর জন্য।'
        );
      }

      const existing = await selectRows('payments', {
        select: 'id',
        member_id: `eq.${auth.member_id}`,
        payment_type: 'eq.profit_share',
        status: 'in.(pending,verified)',
        limit: '1'
      });

      if (existing.length) {
        return fail(
          'এই মেয়াদের Profit Share report ইতিমধ্যে জমা হয়েছে।'
        );
      }

      const profit = Number(body.profit_bdt);
      const sender = cleanText(body.sender_number, 40);
      const txn = cleanText(body.transaction_id, 100);

      if (
        !Number.isFinite(profit) ||
        profit < 0 ||
        profit > 100000000 ||
        !sender ||
        !txn
      ) {
        return fail(
          'Net Profit, bKash Sender Number ও Transaction ID সঠিকভাবে দিন।'
        );
      }

      const fee = Math.round(profit * 0.30 * 100) / 100;

      await insertRow('payments', {
        member_id: auth.member_id,
        payment_type: 'profit_share',
        amount_bdt: fee,
        reported_profit_bdt: profit,
        admin_fee_bdt: fee,
        sender_number: sender,
        transaction_id: txn,
        status: 'pending'
      });

      await audit(
        `MEMBER:${auth.member.username}`,
        'PROFIT_REPORT',
        `Reported net profit BDT ${profit}; 30% fee BDT ${fee}`
      );

      return json({
        ok: true,
        fee,
        message: `৩০% হিসাব অনুযায়ী Admin-কে ৳${fee.toFixed(2)} পাঠানোর তথ্য জমা হয়েছে। Admin যাচাই করবেন।`
      });
    }

    // SAVE MM STATE
    if (action === 'save_mm_state') {
      const auth = await mustMember(request);

      if (isExpired(auth.member)) {
        return fail(
          'আপনার Access মেয়াদ শেষ। Sheet save করা যাবে না।',
          403
        );
      }

      const state = validMmState(body.state);

      if (!state) {
        return fail('Sheet-এর হিসাব/সেটিংস যাচাই করা যায়নি।');
      }

      await db('mm_states', {
        method: 'POST',
        query: { on_conflict: 'member_id' },
        body: {
          member_id: auth.member_id,
          state,
          updated_at: isoNow()
        },
        prefer: 'resolution=merge-duplicates,return=minimal'
      });

      return json({ ok: true });
    }

    // ADMIN OVERVIEW
    if (action === 'admin_overview') {
      await mustAdmin(request);

      const [
        requests,
        payments,
        members,
        messages,
        logs,
        settingRows
      ] = await Promise.all([
        selectRows('access_requests', {
          select: '*',
          order: 'submitted_at.desc',
          limit: '100'
        }),
        selectRows('payments', {
          select: '*',
          order: 'submitted_at.desc',
          limit: '100'
        }),
        selectRows('members', {
          select: 'id,full_name,contact_number,telegram_username,username,plan_type,status,starts_at,expires_at,created_at',
          order: 'created_at.desc',
          limit: '200'
        }),
        selectRows('contact_messages', {
          select: '*',
          order: 'created_at.desc',
          limit: '100'
        }),
        selectRows('audit_logs', {
          select: '*',
          order: 'created_at.desc',
          limit: '80'
        }),
        selectRows('app_settings', {
          select: 'setting_key,setting_value'
        })
      ]);

      const memberNames = Object.fromEntries(
        members.map(m => [m.id, m.username])
      );

      return json({
        ok: true,
        data: {
          requests,
          payments: payments.map(p => ({
            ...p,
            username: memberNames[p.member_id] || 'Unknown'
          })),
          members,
          messages,
          logs,
          settings: getSettingMap(settingRows)
        }
      });
    }

    // APPROVE MEMBER APPLICATION
    if (action === 'admin_approve_request') {
      await mustAdmin(request);

      const requestId = cleanText(body.request_id, 50);
      const username = normaliseUsername(body.username);
      const password = String(body.password || '');

      const rows = await selectRows('access_requests', {
        select: '*',
        id: `eq.${requestId}`,
        status: 'eq.pending',
        limit: '1'
      });

      const req = rows[0];

      if (!req) {
        return fail('Pending আবেদন পাওয়া যায়নি।');
      }

      if (username.length < 4 || password.length < 10) {
        return fail(
          'Username কমপক্ষে ৪ অক্ষর এবং Password কমপক্ষে ১০ অক্ষর দিন।'
        );
      }

      const duplicate = await selectRows('members', {
        select: 'id,contact_number,auth_user_id',
        username: `eq.${username}`,
        limit: '1'
      });

      if (
        duplicate.length &&
        normalizePhone(duplicate[0].contact_number) !==
          normalizePhone(req.contact_number)
      ) {
        return fail(
          'এই Username অন্য একজন ব্যবহার করছেন। আলাদা Username দিন।'
        );
      }

      const now = isoNow();

      const authUser = await createOrUpdateAuthUser(
        username,
        password,
        duplicate[0]?.auth_user_id || null
      );

      const memberData = {
        full_name: req.full_name,
        contact_number: req.contact_number,
        telegram_username: req.telegram_username,
        username,
        auth_user_id: authUser.id,
        plan_type: req.plan_type,
        status: 'active',
        starts_at: now,
        expires_at: expiryFromNow(30),
        updated_at: now
      };

      let member;

      if (duplicate.length) {
        const updated = await patchRows(
          'members',
          { id: `eq.${duplicate[0].id}` },
          memberData
        );

        member = updated[0];
      } else {
        member = await insertRow('members', memberData);
      }

      await patchRows(
        'access_requests',
        { id: `eq.${requestId}` },
        {
          status: 'approved',
          member_id: member.id,
          reviewed_at: now,
          reviewed_by: normalizePhone(env.ADMIN_PHONE),
          admin_note: 'Approved by Admin'
        }
      );

      await audit(
        'ADMIN',
        'APPROVE_REQUEST',
        `Request ${requestId}; member ${username}; plan ${req.plan_type}`
      );

      return json({
        ok: true,
        credentials: {
          username,
          password,
          expiresAt: member.expires_at
        },
        message: 'সদস্যের account তৈরি হয়েছে। Username ও Password নিরাপদে তাকে পাঠান।'
      });
    }

    // REJECT MEMBER APPLICATION
    if (action === 'admin_reject_request') {
      await mustAdmin(request);

      const requestId = cleanText(body.request_id, 50);

      await patchRows(
        'access_requests',
        {
          id: `eq.${requestId}`,
          status: 'eq.pending'
        },
        {
          status: 'rejected',
          admin_note: cleanText(body.note, 500),
          reviewed_at: isoNow(),
          reviewed_by: normalizePhone(env.ADMIN_PHONE)
        }
      );

      await audit(
        'ADMIN',
        'REJECT_REQUEST',
        `Request ${requestId}`
      );

      return json({
        ok: true,
        message: 'আবেদন Reject করা হয়েছে।'
      });
    }

    // VERIFY PAYMENT
    if (action === 'admin_verify_payment') {
      await mustAdmin(request);

      const id = cleanText(body.payment_id, 50);

      const decision =
        body.decision === 'verified'
          ? 'verified'
          : body.decision === 'rejected'
            ? 'rejected'
            : '';

      if (!decision) {
        return fail('সঠিক সিদ্ধান্ত দিন।');
      }

      const rows = await selectRows('payments', {
        select: '*',
        id: `eq.${id}`,
        status: 'eq.pending',
        limit: '1'
      });

      const payment = rows[0];

      if (!payment) {
        return fail('Pending payment পাওয়া যায়নি।');
      }

      await patchRows(
        'payments',
        { id: `eq.${id}` },
        {
          status: decision,
          admin_note: cleanText(body.note, 500),
          reviewed_at: isoNow(),
          reviewed_by: normalizePhone(env.ADMIN_PHONE)
        }
      );

      if (
        decision === 'verified' &&
        payment.payment_type === 'fixed_30'
      ) {
        await patchRows(
          'members',
          { id: `eq.${payment.member_id}` },
          {
            status: 'active',
            plan_type: 'fixed_30',
            starts_at: isoNow(),
            expires_at: expiryFromNow(30),
            updated_at: isoNow()
          }
        );
      }

      await audit(
        'ADMIN',
        `PAYMENT_${decision.toUpperCase()}`,
        `Payment ${id}; type ${payment.payment_type}; amount BDT ${payment.amount_bdt}`
      );

      return json({
        ok: true,
        message: decision === 'verified'
          ? 'Payment যাচাই করে DONE করা হয়েছে।'
          : 'Payment Reject করা হয়েছে।'
      });
    }

    // UPDATE CONTACT MESSAGE
    if (action === 'admin_update_message') {
      await mustAdmin(request);

      const id = cleanText(body.message_id, 50);
      const status = ['read', 'closed'].includes(body.status)
        ? body.status
        : '';

      if (!status) {
        return fail('সঠিক message status দিন।');
      }

      await patchRows(
        'contact_messages',
        {
          id: `eq.${id}`,
          status: 'neq.closed'
        },
        {
          status,
          reviewed_at: isoNow()
        }
      );

      await audit(
        'ADMIN',
        `MESSAGE_${status.toUpperCase()}`,
        `Message ${id}`
      );

      return json({
        ok: true,
        message: 'Message status update হয়েছে।'
      });
    }

    // UPDATE MEMBER STATUS
    if (action === 'admin_update_member') {
      await mustAdmin(request);

      const id = cleanText(body.member_id, 50);

      const status =
        body.status === 'suspended'
          ? 'suspended'
          : body.status === 'active'
            ? 'active'
            : '';

      if (!status) {
        return fail('সঠিক account status দিন।');
      }

      await patchRows(
        'members',
        { id: `eq.${id}` },
        {
          status,
          updated_at: isoNow()
        }
      );

      await audit(
        'ADMIN',
        `MEMBER_${status.toUpperCase()}`,
        `Member ${id}`
      );

      return json({
        ok: true,
        message: 'Member status update হয়েছে।'
      });
    }

    // UPDATE SETTINGS
    if (action === 'admin_update_settings') {
      await mustAdmin(request);

      const price = Number(body.fixed_package_bdt);
      const bkash = cleanText(body.bkash_number, 40);
      const whatsapp = cleanText(body.whatsapp_number, 40);
      const telegram = cleanText(body.telegram_username, 40).replace(/^@+/, '');

      if (
        !Number.isFinite(price) ||
        price < 500 ||
        price > 100000 ||
        !bkash ||
        !whatsapp ||
        !telegram
      ) {
        return fail(
          'Package price, bKash, WhatsApp ও Telegram তথ্য সঠিকভাবে দিন।'
        );
      }

      const entries = [
        ['fixed_package_bdt', String(price)],
        ['bkash_number', bkash],
        ['whatsapp_number', whatsapp],
        ['telegram_username', telegram]
      ];

      for (const [setting_key, setting_value] of entries) {
        await db('app_settings', {
          method: 'POST',
          query: { on_conflict: 'setting_key' },
          body: {
            setting_key,
            setting_value,
            updated_at: isoNow()
          },
          prefer: 'resolution=merge-duplicates,return=minimal'
        });
      }

      await audit(
        'ADMIN',
        'SETTINGS_UPDATE',
        'Updated price/payment/contact settings'
      );

      return json({
        ok: true,
        message: 'Settings সংরক্ষণ হয়েছে।'
      });
    }

    return fail('অজানা Action।', 404);

  } catch (error) {
    console.error(
      'TRADER MILON API error:',
      error.message,
      error.database || ''
    );

    const status = Number(error.status) || 500;

    const message = status >= 500
      ? 'Server/Database সংযোগে সমস্যা হয়েছে। Cloudflare Worker log ও Supabase setup পরীক্ষা করুন।'
      : error.message;

    return fail(message, status);
  }
};
