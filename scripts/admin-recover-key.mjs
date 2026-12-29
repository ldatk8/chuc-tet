#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import mongoose from 'mongoose';
import {
  computeOwnerCodeLookupWithSecret,
  deriveRecoveryPublicKey,
  exportRecoveryPublicKey,
  formatOwnerCode,
  generateOwnerCode,
  generateRecoveryKeyPair,
  getRecoveryPublicKeyFingerprint,
  hashOwnerCode,
  isEncryptedPrivateKeyPem,
  normalizeOwnerCode,
  openOwnerCodeRecovery,
  parseRecoveryPrivateKey,
  parseRecoveryPublicKey,
  sealOwnerCodeForRecovery,
  verifyOwnerCode,
} from '../src/lib/owner-recovery-crypto.mjs';

const DEFAULT_PRIVATE_KEY_FILENAME = 'owner-recovery-private.pem';
const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

const BOOLEAN_FLAGS = new Set([
  'help',
  'yes',
  'force',
  'no-passphrase',
  'keep-sessions',
  'unlink-google',
  'with-lookup',
  'defer-lookup',
]);

function parseDotEnvFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = {};

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    let key = line.slice(0, eqIndex).trim();
    if (key.startsWith('export ')) {
      key = key.slice(7).trim();
    }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      continue;
    }

    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') {
        value = value.replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\"/g, '"');
      }
    }

    parsed[key] = value;
  }

  return parsed;
}

function loadEnvironment(explicitEnvFile) {
  const loadedFiles = [];

  if (explicitEnvFile) {
    const resolved = path.resolve(process.cwd(), explicitEnvFile);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Không tìm thấy file env: ${resolved}`);
    }
    const vars = parseDotEnvFile(resolved);
    for (const [k, v] of Object.entries(vars)) {
      if (process.env[k] === undefined || process.env[k] === '') {
        process.env[k] = v;
      }
    }
    loadedFiles.push(resolved);
    return loadedFiles;
  }

  for (const candidate of ['.env.local', '.env']) {
    const resolved = path.resolve(process.cwd(), candidate);
    if (fs.existsSync(resolved)) {
      const vars = parseDotEnvFile(resolved);
      for (const [k, v] of Object.entries(vars)) {
        if (process.env[k] === undefined || process.env[k] === '') {
          process.env[k] = v;
        }
      }
      loadedFiles.push(resolved);
    }
  }

  return loadedFiles;
}

function parseCliArgs(argv) {
  const args = [...argv];
  const command = args[0] && !args[0].startsWith('-') ? args.shift() : 'help';
  const flags = {};
  const positionals = [];

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token === '--') {
      positionals.push(...args.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx > 2) {
        const key = token.slice(2, eqIdx);
        flags[key] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = args[i + 1];
        if (!BOOLEAN_FLAGS.has(key) && next !== undefined && !next.startsWith('--')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (token === '-h') {
      flags.help = true;
    } else if (token === '-y') {
      flags.yes = true;
    } else {
      positionals.push(token);
    }
  }

  return { command, flags, positionals };
}

function getStringFlag(flags, name) {
  const value = flags[name];
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return undefined;
}

function redactMongoUri(uri) {
  try {
    const parsed = new URL(uri);
    const auth = parsed.username ? '***@' : '';
    const dbName = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
    return `${parsed.protocol}//${auth}${parsed.host}${dbName}`;
  } catch {
    return '(redacted MongoDB URI)';
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatDateVN(dateValue) {
  if (!dateValue) {
    return 'N/A';
  }
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function promptLine(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptSecret(question) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    return Promise.reject(
      new Error(
        'Không thể nhập mật khẩu ẩn trong môi trường non-TTY. Hãy truyền qua biến môi trường với --passphrase-env <TEN_BIEN>.'
      )
    );
  }

  return new Promise((resolve, reject) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    let value = '';

    stdin.setRawMode(true);
    stdin.resume();

    function cleanup() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    }

    function onData(chunk) {
      const text = chunk.toString('utf8');
      for (const ch of text) {
        if (ch === '\u0003') {
          cleanup();
          process.stdout.write('\n');
          reject(new Error('Đã hủy bởi người dùng (Ctrl+C).'));
          return;
        }
        if (ch === '\r' || ch === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
          continue;
        }
        value += ch;
      }
    }

    stdin.on('data', onData);
  });
}

function resolvePrivateKeySource(flags) {
  const inlineEnvKey = process.env.OWNER_RECOVERY_PRIVATE_KEY?.trim();
  const explicitFile = getStringFlag(flags, 'key');
  const envFile = process.env.OWNER_RECOVERY_PRIVATE_KEY_FILE?.trim();

  if (explicitFile) {
    const resolved = path.resolve(process.cwd(), explicitFile);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Không tìm thấy file private key tại: ${resolved}`);
    }
    return {
      sourceLabel: resolved,
      rawText: fs.readFileSync(resolved, 'utf8'),
    };
  }

  if (envFile) {
    const resolved = path.resolve(process.cwd(), envFile);
    if (!fs.existsSync(resolved)) {
      throw new Error(
        `Không tìm thấy file private key (OWNER_RECOVERY_PRIVATE_KEY_FILE): ${resolved}`
      );
    }
    return {
      sourceLabel: resolved,
      rawText: fs.readFileSync(resolved, 'utf8'),
    };
  }

  const defaultPath = path.resolve(process.cwd(), DEFAULT_PRIVATE_KEY_FILENAME);
  if (fs.existsSync(defaultPath)) {
    return {
      sourceLabel: defaultPath,
      rawText: fs.readFileSync(defaultPath, 'utf8'),
    };
  }

  if (inlineEnvKey) {
    return {
      sourceLabel: 'env:OWNER_RECOVERY_PRIVATE_KEY',
      rawText: inlineEnvKey,
    };
  }

  throw new Error(
    `Không tìm thấy private key (${DEFAULT_PRIVATE_KEY_FILENAME}).\n` +
      'Hãy chạy `npm run admin:key -- init` để khởi tạo cặp khóa hoặc truyền `--key <đường-dẫn-file.pem>`.'
  );
}

async function resolvePassphrase(flags, requiredForEncrypted) {
  const envName = getStringFlag(flags, 'passphrase-env');
  if (envName) {
    const fromEnv = process.env[envName];
    if (!fromEnv) {
      throw new Error(`Biến môi trường ${envName} đang trống.`);
    }
    return fromEnv;
  }

  if (process.env.OWNER_RECOVERY_PASSPHRASE) {
    return process.env.OWNER_RECOVERY_PASSPHRASE;
  }

  if (!requiredForEncrypted) {
    return undefined;
  }

  return promptSecret('Nhập passphrase mở khóa private key: ');
}

async function loadPrivateKeyObject(flags) {
  const { sourceLabel, rawText } = resolvePrivateKeySource(flags);
  const encrypted = isEncryptedPrivateKeyPem(rawText);
  const passphrase = await resolvePassphrase(flags, encrypted);

  try {
    const privateKey = parseRecoveryPrivateKey(rawText, passphrase);
    return { privateKey, sourceLabel, encrypted };
  } catch (error) {
    throw new Error(
      `Không thể đọc private key từ ${sourceLabel}. ` +
        (encrypted
          ? 'Kiểm tra lại passphrase đã nhập.'
          : error instanceof Error
            ? error.message
            : String(error))
    );
  }
}

async function withMongoHouses(flags, fn) {
  const uri = getStringFlag(flags, 'uri') || process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      'Thiếu MONGODB_URI.\n' +
        'Hãy cấu hình trong .env.local, hoặc truyền `--env-file atlas-credentials.env`, hoặc truyền `--uri "mongodb+srv://..."`.'
    );
  }

  mongoose.set('sanitizeFilter', true);

  // Short-lived admin CLI connection: minimal pool (1-2 sequential ops) and fast timeout if IP/network is blocked.
  await mongoose.connect(uri, {
    bufferCommands: false,
    maxPoolSize: 2,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 8_000,
    socketTimeoutMS: 15_000,
  });

  try {
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Không thể lấy đối tượng MongoDB database sau khi kết nối.');
    }
    const houses = db.collection('houses');
    return await fn(houses, uri);
  } finally {
    await mongoose.disconnect();
  }
}

function buildHouseUrl(slug) {
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  return base ? `${base}/nha/${slug}` : `/nha/${slug}`;
}

function printHelp() {
  console.log(`
====================================================================
  CHÚC TẾT — CÔNG CỤ KHÔI PHỤC MÃ CHỦ NHÀ (CHỈ DÀNH CHO ADMIN DB)
====================================================================

Cơ chế bảo mật:
  • Web app CHỈ giữ PUBLIC KEY (OWNER_RECOVERY_PUBLIC_KEY) để mã hóa.
  • Duy nhất bạn giữ PRIVATE KEY offline (owner-recovery-private.pem)
    + quyền kết nối MongoDB mới có thể giải mã hoặc cấp lại mã chủ nhà.
  • Không có bất kỳ API web hay trang admin nào trên Internet.

Các lệnh hỗ trợ:

  1) Khởi tạo cặp khóa X25519 (chạy 1 lần duy nhất trên máy của bạn):
     npm run admin:key -- init [--out owner-recovery-private.pem] [--no-passphrase] [--force]

  2) Kiểm tra private key local khớp với OWNER_RECOVERY_PUBLIC_KEY:
     npm run admin:key -- check [--key <file.pem>] [--env-file <.env>]

  3) Tìm nhà trong MongoDB theo tên / tiêu đề / slug / email (read-only):
     npm run admin:key -- find --query "Tên hoặc slug" [--env-file <.env>]
     npm run admin:key -- find --latest 15 [--env-file <.env>]

  4) Khôi phục ĐÚNG MÃ GỐC đã mất từ MongoDB (read-only, không đổi mã):
     npm run admin:key -- recover --slug <slug> [--key <file.pem>] [--env-file <.env>]

  5) Giải mã OFFLINE (không cần kết nối DB — copy ownerCodeRecovery từ Atlas):
     npm run admin:key -- decrypt --slug <slug> --payload "v1...." [--key <file.pem>]

  6) Cấp MÃ MỚI trực tiếp trên MongoDB (dùng cho nhà cũ chưa mã hóa,
     hoặc khi mã cũ bị lộ cần vô hiệu hóa phiên đăng nhập cũ):
     npm run admin:key -- reset --slug <slug> [--keep-sessions] [--unlink-google] [--yes]

Tùy chọn chung:
  --env-file <path>         Chỉ định file env (mặc định tự đọc .env.local)
  --uri <mongodb-uri>       Ghi đè MONGODB_URI
  --key <path>              Đường dẫn file private key PEM
  --passphrase-env <VAR>    Đọc passphrase từ biến môi trường thay vì gõ tay
`);
}

async function cmdInit(flags) {
  const outPath = path.resolve(
    process.cwd(),
    getStringFlag(flags, 'out') || DEFAULT_PRIVATE_KEY_FILENAME
  );

  if (fs.existsSync(outPath) && !flags.force) {
    throw new Error(
      `File private key đã tồn tại tại: ${outPath}\n` +
        'KHÔNG ghi đè để tránh mất khả năng giải mã các nhà đã tạo!\n' +
        'Nếu chắc chắn muốn tạo khóa mới, hãy truyền thêm `--force` (hoặc `--out <tên-khác.pem>`).'
    );
  }

  let passphrase;
  if (flags['no-passphrase']) {
    passphrase = undefined;
  } else if (getStringFlag(flags, 'passphrase-env') || process.env.OWNER_RECOVERY_PASSPHRASE) {
    passphrase = await resolvePassphrase(flags, true);
  } else if (process.stdin.isTTY) {
    console.log(
      'Khuyến nghị đặt passphrase để bảo vệ file private key (hoặc nhấn Enter để bỏ qua):'
    );
    const first = await promptSecret('Passphrase (tùy chọn): ');
    if (first.length > 0) {
      const confirm = await promptSecret('Nhập lại passphrase để xác nhận: ');
      if (first !== confirm) {
        throw new Error('Hai lần nhập passphrase không khớp. Vui lòng chạy lại.');
      }
      passphrase = first;
    }
  }

  const { publicKey, privateKeyPem, fingerprint, encrypted } =
    generateRecoveryKeyPair({ passphrase });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, privateKeyPem, { encoding: 'utf8', mode: 0o600 });

  console.log('\nĐã khởi tạo cặp khóa khôi phục X25519 thành công!\n');
  console.log(`  Private key file : ${outPath}`);
  console.log(`  Bảo vệ passphrase: ${encrypted ? 'CÓ (PKCS#8 AES-256-CBC)' : 'Không'}`);
  console.log(`  Public key FP    : ${fingerprint}`);
  console.log('\n--- BƯỚC TIẾP THEO (CHỈ COPY DÒNG DƯỚI VÀO .env.local & VERCEL) ---\n');
  console.log(`OWNER_RECOVERY_PUBLIC_KEY=${publicKey}`);
  console.log('\n--- LƯU Ý BẢO MẬT QUAN TRỌNG ---');
  console.log('  1. TUYỆT ĐỐI KHÔNG upload file private key lên Vercel hay commit lên Git.');
  console.log('  2. Hãy sao lưu file private key này (và passphrase nếu có) vào trình quản lý mật khẩu.');
  console.log('  3. Sau khi thêm OWNER_RECOVERY_PUBLIC_KEY trên Vercel, hãy Redeploy để kích hoạt.');
}

async function cmdCheck(flags) {
  const { privateKey, sourceLabel, encrypted } = await loadPrivateKeyObject(flags);
  const derivedPublicKey = deriveRecoveryPublicKey(privateKey);
  const derivedFp = getRecoveryPublicKeyFingerprint(derivedPublicKey);

  console.log('\nKiểm tra cấu hình khôi phục mã chủ nhà:\n');
  console.log(`  Private key      : ${sourceLabel} (${encrypted ? 'được mã hóa passphrase' : 'không passphrase'})`);
  console.log(`  Derived PubKey FP: ${derivedFp}`);

  const envPubRaw = process.env.OWNER_RECOVERY_PUBLIC_KEY?.trim();
  if (!envPubRaw) {
    console.log('  Env Public Key   : CHƯA CẤU HÌNH (OWNER_RECOVERY_PUBLIC_KEY trống)');
    console.log(`\n  Gợi ý thêm vào .env.local & Vercel:\n  OWNER_RECOVERY_PUBLIC_KEY=${derivedPublicKey}`);
  } else {
    const parsedEnvPub = parseRecoveryPublicKey(envPubRaw);
    const normalizedEnvPub = exportRecoveryPublicKey(parsedEnvPub);
    const envFp = getRecoveryPublicKeyFingerprint(parsedEnvPub);
    const matches = normalizedEnvPub === derivedPublicKey;

    console.log(`  Env Public Key FP: ${envFp}`);
    console.log(`  Khớp cặp khóa    : ${matches ? 'OK (KHỚP 100%)' : 'KHÔNG KHỚP!'}`);
    if (!matches) {
      throw new Error(
        'OWNER_RECOVERY_PUBLIC_KEY trong env KHÔNG khớp với private key local!'
      );
    }
  }

  // Self-test seal + open + wrong-slug AAD rejection
  const testCode = generateOwnerCode();
  const testSlug = 'selftest12';
  const sealed = sealOwnerCodeForRecovery(testCode, testSlug, derivedPublicKey);
  const opened = openOwnerCodeRecovery(sealed, testSlug, privateKey);
  if (opened !== testCode) {
    throw new Error('Self-test mã hóa/giải mã thất bại!');
  }

  let wrongSlugRejected = false;
  try {
    openOwnerCodeRecovery(sealed, 'wrongslug9', privateKey);
  } catch {
    wrongSlugRejected = true;
  }
  if (!wrongSlugRejected) {
    throw new Error('Self-test kiểm tra AAD slug thất bại!');
  }

  console.log('  Self-test crypto : OK (X25519 + HKDF-SHA256 + AES-256-GCM + AAD slug)');
  console.log(
    `  MONGODB_URI      : ${
      process.env.MONGODB_URI ? redactMongoUri(process.env.MONGODB_URI) : 'Chưa đặt'
    }\n`
  );
}

async function cmdFind(flags, positionals) {
  const queryText = getStringFlag(flags, 'query') || positionals[0];
  const slugFilter = getStringFlag(flags, 'slug');
  const latestRaw = getStringFlag(flags, 'latest');
  const limit = Math.min(Math.max(Number.parseInt(latestRaw || '15', 10) || 15, 1), 100);

  await withMongoHouses(flags, async (houses, uri) => {
    let filter = {};

    if (slugFilter) {
      filter = { slug: slugFilter };
    } else if (queryText) {
      const regex = new RegExp(escapeRegex(queryText), 'i');
      filter = {
        $or: [
          { slug: regex },
          { ownerName: regex },
          { title: regex },
          { ownerEmail: regex },
        ],
      };
    }

    const docs = await houses
      .find(filter, {
        projection: {
          slug: 1,
          ownerName: 1,
          title: 1,
          ownerEmail: 1,
          ownerGoogleSub: 1,
          ownerCodeRecovery: 1,
          ownerCodeVersion: 1,
          wishCount: 1,
          createdAt: 1,
        },
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    console.log(`\nDB: ${redactMongoUri(uri)}`);
    console.log(`Tìm thấy ${docs.length} nhà${queryText ? ` khớp "${queryText}"` : ''}:\n`);

    if (docs.length === 0) {
      console.log('  (Không có kết quả nào)\n');
      return;
    }

    for (const doc of docs) {
      const hasRecovery = typeof doc.ownerCodeRecovery === 'string' && doc.ownerCodeRecovery.length > 0;
      const version =
        typeof doc.ownerCodeVersion === 'number' && doc.ownerCodeVersion >= 1
          ? doc.ownerCodeVersion
          : 1;
      console.log(`• slug     : ${doc.slug}`);
      console.log(`  Gia chủ  : ${doc.ownerName} — "${doc.title}"`);
      console.log(`  Lời chúc : ${doc.wishCount ?? 0} | Phiên bản key: v${version} | Tạo lúc: ${formatDateVN(doc.createdAt)}`);
      console.log(
        `  Khôi phục: ${
          hasRecovery
            ? 'CÓ THỂ KHÔI PHỤC MÃ GỐC (dùng lệnh recover)'
            : 'CHƯA CÓ BẢN MÃ HÓA (nhà cũ -> dùng lệnh reset để cấp mã mới)'
        }`
      );
      if (doc.ownerGoogleSub || doc.ownerEmail) {
        console.log(`  Google   : Đã liên kết${doc.ownerEmail ? ` (${doc.ownerEmail})` : ''}`);
      }
      console.log('');
    }
  });
}

async function cmdRecover(flags, positionals) {
  const slug = getStringFlag(flags, 'slug') || positionals[0];
  if (!slug || !SLUG_REGEX.test(slug)) {
    throw new Error('Vui lòng truyền `--slug <slug-nha>` hợp lệ.');
  }

  await withMongoHouses(flags, async (houses, uri) => {
    const house = await houses.findOne(
      { slug },
      {
        projection: {
          slug: 1,
          ownerName: 1,
          title: 1,
          ownerCodeHash: 1,
          ownerCodeLookup: 1,
          ownerCodeRecovery: 1,
          ownerCodeVersion: 1,
          createdAt: 1,
        },
      }
    );

    if (!house) {
      throw new Error(`Không tìm thấy nhà nào có slug "${slug}" trong DB (${redactMongoUri(uri)}).`);
    }

    console.log(`\nDB       : ${redactMongoUri(uri)}`);
    console.log(`Nhà Tết  : ${house.title} (Gia chủ: ${house.ownerName})`);
    console.log(`Slug     : ${house.slug}`);
    console.log(`Tạo lúc  : ${formatDateVN(house.createdAt)}`);

    if (!house.ownerCodeRecovery) {
      console.log('\n[!] Nhà này chưa có dữ liệu `ownerCodeRecovery` (được tạo trước khi bật OWNER_RECOVERY_PUBLIC_KEY).');
      console.log('    Không thể giải mã lại mã cũ vì DB chỉ có hash một chiều (scrypt).');
      console.log('    Để cấp mã mới cho chủ nhà, hãy chạy:\n');
      console.log(`    npm run admin:key -- reset --slug ${house.slug}\n`);
      process.exitCode = 2;
      return;
    }

    const { privateKey } = await loadPrivateKeyObject(flags);
    const recoveredCode = openOwnerCodeRecovery(
      house.ownerCodeRecovery,
      house.slug,
      privateKey
    );

    const hashMatches =
      typeof house.ownerCodeHash === 'string' &&
      verifyOwnerCode(recoveredCode, house.ownerCodeHash);

    console.log('\n================ MÃ CHỦ NHÀ ĐÃ KHÔI PHỤC ================');
    console.log(`  Mã chủ nhà : ${recoveredCode}`);
    console.log(`  Đường dẫn  : ${buildHouseUrl(house.slug)}`);
    console.log(
      `  Xác thực DB: ${
        hashMatches
          ? 'OK — Khớp 100% với ownerCodeHash đang lưu trong MongoDB'
          : 'CẢNH BÁO — Mã giải mã KHÔNG khớp ownerCodeHash hiện tại! Hãy dùng lệnh reset.'
      }`
    );
    console.log('=========================================================\n');

    if (!hashMatches) {
      process.exitCode = 3;
    }
  });
}

async function cmdDecrypt(flags) {
  const slug = getStringFlag(flags, 'slug');
  const payload = getStringFlag(flags, 'payload');

  if (!slug || !SLUG_REGEX.test(slug)) {
    throw new Error('Vui lòng truyền `--slug <slug-nha>` hợp lệ.');
  }
  if (!payload) {
    throw new Error('Vui lòng truyền `--payload "<giá-trị-ownerCodeRecovery-từ-DB>"`.');
  }

  const { privateKey } = await loadPrivateKeyObject(flags);
  const recoveredCode = openOwnerCodeRecovery(payload, slug, privateKey);

  console.log('\n================ GIẢI MÃ OFFLINE THÀNH CÔNG ================');
  console.log(`  Slug       : ${slug}`);
  console.log(`  Mã chủ nhà : ${recoveredCode}`);
  console.log('============================================================\n');
}

async function cmdReset(flags, positionals) {
  const slug = getStringFlag(flags, 'slug') || positionals[0];
  if (!slug || !SLUG_REGEX.test(slug)) {
    throw new Error('Vui lòng truyền `--slug <slug-nha>` hợp lệ.');
  }

  const customCode = getStringFlag(flags, 'code');
  const newCode = customCode ? formatOwnerCode(customCode) : generateOwnerCode();
  if (normalizeOwnerCode(newCode).length < 8 || newCode.length > 32) {
    throw new Error('Mã chủ nhà mới phải có từ 8 đến 32 ký tự chữ/số.');
  }

  const keepSessions = Boolean(flags['keep-sessions']);
  const unlinkGoogle = Boolean(flags['unlink-google']);
  const forceWithLookup = Boolean(flags['with-lookup']);
  const forceDeferLookup = Boolean(flags['defer-lookup']);

  if (forceWithLookup && forceDeferLookup) {
    throw new Error('Không thể dùng đồng thời --with-lookup và --defer-lookup.');
  }

  // Try to resolve public key (from env or local private key) so the new code is ALSO recoverable!
  let recoveryPublicKey = null;
  let loadedPrivateKey = null;
  const envPubRaw = process.env.OWNER_RECOVERY_PUBLIC_KEY?.trim();
  if (envPubRaw) {
    recoveryPublicKey = parseRecoveryPublicKey(envPubRaw);
  } else {
    try {
      const loaded = await loadPrivateKeyObject(flags);
      loadedPrivateKey = loaded.privateKey;
      recoveryPublicKey = parseRecoveryPublicKey(
        deriveRecoveryPublicKey(loaded.privateKey)
      );
    } catch {
      // Optional: reset can still proceed without recovery public key, with a warning.
    }
  }

  await withMongoHouses(flags, async (houses, uri) => {
    const house = await houses.findOne(
      { slug },
      {
        projection: {
          _id: 1,
          slug: 1,
          ownerName: 1,
          title: 1,
          ownerCodeHash: 1,
          ownerCodeLookup: 1,
          ownerCodeRecovery: 1,
          ownerCodeVersion: 1,
          ownerGoogleSub: 1,
          ownerEmail: 1,
          wishCount: 1,
          createdAt: 1,
        },
      }
    );

    if (!house) {
      throw new Error(`Không tìm thấy nhà nào có slug "${slug}" trong DB (${redactMongoUri(uri)}).`);
    }

    const currentVersion =
      typeof house.ownerCodeVersion === 'number' &&
      Number.isInteger(house.ownerCodeVersion) &&
      house.ownerCodeVersion >= 1
        ? house.ownerCodeVersion
        : 1;
    const nextVersion = keepSessions ? currentVersion : currentVersion + 1;

    console.log(`\nDB         : ${redactMongoUri(uri)}`);
    console.log(`Nhà Tết    : ${house.title} (Gia chủ: ${house.ownerName})`);
    console.log(`Slug       : ${house.slug} | Lời chúc: ${house.wishCount ?? 0}`);
    console.log(`Tạo lúc    : ${formatDateVN(house.createdAt)}`);
    console.log(
      `Phiên cũ   : ${
        keepSessions
          ? `Giữ nguyên (v${currentVersion})`
          : `Vô hiệu hóa tất cả cookie cũ (v${currentVersion} -> v${nextVersion})`
      }`
    );
    if (unlinkGoogle) {
      console.log('Google Auth: Sẽ GỠ liên kết tài khoản Google hiện tại.');
    }

    if (house.ownerCodeRecovery) {
      console.log(
        '\n[Lưu ý] Nhà này ĐÃ CÓ bản mã hóa khôi phục. Nếu chỉ muốn lấy lại mã cũ mà không đổi mã,'
      );
      console.log(`        hãy hủy và chạy: npm run admin:key -- recover --slug ${house.slug}`);
    }

    if (!flags.yes) {
      const answer = await promptLine(
        `\nNhập chính xác slug "${house.slug}" để xác nhận CẤP MÃ MỚI (nhấn Enter để hủy): `
      );
      if (answer !== house.slug) {
        console.log('Đã hủy thao tác. DB không bị thay đổi.\n');
        return;
      }
    }

    // Decide ownerCodeLookup safely so local vs production AUTH_SECRET mismatch never breaks global login.
    const authSecret = process.env.AUTH_SECRET?.trim();
    let nextLookup = null;
    let lookupNote = '';

    if (forceDeferLookup) {
      nextLookup = null;
      lookupNote = 'Để null (Vercel sẽ tự động cập nhật ở lần đăng nhập đầu tiên).';
    } else if (forceWithLookup) {
      if (!authSecret) {
        throw new Error('Đã truyền --with-lookup nhưng thiếu AUTH_SECRET trong env.');
      }
      nextLookup = computeOwnerCodeLookupWithSecret(newCode, authSecret);
      lookupNote = 'Đã tính sẵn bằng AUTH_SECRET từ env.';
    } else if (authSecret && house.ownerCodeRecovery && house.ownerCodeLookup) {
      // Opportunistically verify whether local AUTH_SECRET matches production DB's ownerCodeLookup
      // without forcing an unexpected passphrase prompt.
      try {
        if (!loadedPrivateKey) {
          const source = resolvePrivateKeySource(flags);
          const needsPass = isEncryptedPrivateKeyPem(source.rawText);
          const hasNonInteractivePass = Boolean(
            getStringFlag(flags, 'passphrase-env') || process.env.OWNER_RECOVERY_PASSPHRASE
          );
          if (!needsPass || hasNonInteractivePass) {
            const pass = await resolvePassphrase(flags, needsPass);
            loadedPrivateKey = parseRecoveryPrivateKey(source.rawText, pass);
          }
        }
        if (!loadedPrivateKey) {
          throw new Error('skip-auth-secret-check');
        }
        const prevCode = openOwnerCodeRecovery(
          house.ownerCodeRecovery,
          house.slug,
          loadedPrivateKey
        );
        const expectedPrevLookup = computeOwnerCodeLookupWithSecret(prevCode, authSecret);
        if (expectedPrevLookup === house.ownerCodeLookup) {
          nextLookup = computeOwnerCodeLookupWithSecret(newCode, authSecret);
          lookupNote = 'Đã xác minh AUTH_SECRET khớp DB và tính sẵn ownerCodeLookup.';
        } else {
          nextLookup = null;
          lookupNote =
            'Phát hiện AUTH_SECRET local khác với DB -> đặt null để Vercel tự đồng bộ khi chủ nhà đăng nhập lần đầu.';
        }
      } catch {
        nextLookup = null;
        lookupNote =
          'Đặt null (chế độ an toàn) — cả đăng nhập tại / và /nha/<slug> đều hoạt động ngay và Vercel tự đồng bộ lookup.';
      }
    } else {
      nextLookup = null;
      lookupNote =
        'Đặt null (chế độ an toàn, tránh lệch AUTH_SECRET giữa máy local và Vercel) — Vercel tự đồng bộ lookup ở lần đăng nhập đầu tiên.';
    }

    const nextHash = hashOwnerCode(newCode);
    const nextRecovery = recoveryPublicKey
      ? sealOwnerCodeForRecovery(newCode, house.slug, recoveryPublicKey)
      : null;

    const updateSet = {
      ownerCodeHash: nextHash,
      ownerCodeLookup: nextLookup,
      ownerCodeRecovery: nextRecovery,
      ownerCodeVersion: nextVersion,
      updatedAt: new Date(),
    };

    if (unlinkGoogle) {
      updateSet.ownerGoogleSub = null;
      updateSet.ownerEmail = null;
    }

    const result = await houses.updateOne({ _id: house._id }, { $set: updateSet });
    if (result.matchedCount !== 1) {
      throw new Error('Cập nhật MongoDB không thành công (matchedCount !== 1).');
    }

    console.log('\n================ ĐÃ CẤP MÃ CHỦ NHÀ MỚI ================');
    console.log(`  Mã chủ nhà mới : ${newCode}`);
    console.log(`  Đường dẫn      : ${buildHouseUrl(house.slug)}`);
    console.log(`  Phiên bản key  : v${nextVersion}`);
    console.log(
      `  Bản mã hóa mới : ${
        nextRecovery
          ? 'Đã lưu (có thể dùng `recover` về sau)'
          : 'Chưa lưu (thiếu OWNER_RECOVERY_PUBLIC_KEY)'
      }`
    );
    console.log(`  Lookup index   : ${lookupNote}`);
    console.log('=======================================================\n');
  });
}

async function main() {
  const { command, flags, positionals } = parseCliArgs(process.argv.slice(2));

  if (flags.help || command === 'help') {
    printHelp();
    return;
  }

  loadEnvironment(getStringFlag(flags, 'env-file'));

  switch (command) {
    case 'init':
      await cmdInit(flags);
      break;
    case 'check':
      await cmdCheck(flags);
      break;
    case 'find':
      await cmdFind(flags, positionals);
      break;
    case 'recover':
      await cmdRecover(flags, positionals);
      break;
    case 'decrypt':
      await cmdDecrypt(flags);
      break;
    case 'reset':
      await cmdReset(flags, positionals);
      break;
    default:
      console.error(`Lệnh không hợp lệ: "${command}"`);
      printHelp();
      process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('\n[LỖI]', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
