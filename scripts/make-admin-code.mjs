import { createHmac } from 'node:crypto';
const secret = String(process.env.ADMIN_TOTP_SECRET || '').replace(/\s+/g, '').toUpperCase().replace(/=+$/, '');
if (!/^[A-Z2-7]{16,}$/.test(secret)) {
  console.error('ADMIN_TOTP_SECRET local environment variable-এ বৈধ Base32 secret দিন।');
  process.exit(1);
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let bits = '';
for (const ch of secret) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
const bytes = [];
for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
const key = Buffer.from(bytes);
const counter = BigInt(Math.floor(Date.now() / 60000));
const msg = Buffer.alloc(8); msg.writeBigUInt64BE(counter);
const digest = createHmac('sha1', key).update(msg).digest();
const offset = digest[digest.length - 1] & 15;
const binary = ((digest[offset] & 127) << 24) | ((digest[offset + 1] & 255) << 16) | ((digest[offset + 2] & 255) << 8) | (digest[offset + 3] & 255);
const code = String(binary % 1000000).padStart(6, '0');
const remain = 60 - Math.floor((Date.now() / 1000) % 60);
console.log(`TRADER MILON Admin Code: ${code} (আর ${remain} সেকেন্ড বৈধ)`);
