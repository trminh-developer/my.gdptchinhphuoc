import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";

const backendDir = process.cwd();
const require = createRequire(import.meta.url);

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const vars = {};
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

const fileEnv = {
  ...loadEnvFile(path.join(backendDir, ".env")),
  ...loadEnvFile(path.join(backendDir, ".env.local")),
};

function getEnv(key) {
  return process.env[key] ?? fileEnv[key] ?? "";
}

function parseDbUrl(rawUrl, defaultPort) {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const port = parsed.port ? Number(parsed.port) : defaultPort;
    const dbName = parsed.pathname.replace(/^\/+/, "") || "(default)";
    const user = parsed.username ? decodeURIComponent(parsed.username) : "(none)";
    const hasPassword = Boolean(parsed.password);
    const hasPgbouncer = parsed.searchParams.get("pgbouncer") === "true";
    return {
      protocol: parsed.protocol.replace(":", ""),
      host: parsed.hostname,
      port,
      dbName,
      user,
      hasPassword,
      hasPgbouncer,
      masked: `${parsed.protocol}//${user}${hasPassword ? ":***" : ""}@${parsed.hostname}:${port}/${dbName}${parsed.search}`,
    };
  } catch {
    return { invalid: true };
  }
}

function checkTcpPort(host, port, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (ok, reason) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve({ ok, reason });
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true, "open"));
    socket.once("timeout", () => finish(false, "timeout"));
    socket.once("error", (err) => finish(false, err.code || err.message));
    socket.connect(port, host);
  });
}

function inspectGeneratedClient(relPath) {
  const fullDir = path.join(backendDir, relPath);
  const schemaPath = path.join(fullDir, "schema.prisma");
  if (!fs.existsSync(fullDir)) {
    return { exists: false, provider: null, dir: relPath };
  }
  let provider = "unknown";
  if (fs.existsSync(schemaPath)) {
    const schemaText = fs.readFileSync(schemaPath, "utf8");
    const dsMatch = schemaText.match(/datasource\s+\w+\s*\{([\s\S]*?)\}/);
    const providerMatch = dsMatch?.[1]?.match(/provider\s*=\s*"([^"]+)"/);
    if (providerMatch) {
      provider = providerMatch[1];
    }
  }
  return { exists: true, provider, dir: relPath };
}

async function testPrismaQuery(clientRelPath, url) {
  const fullPath = path.join(backendDir, clientRelPath);
  let prisma;
  try {
    const mod = require(fullPath);
    prisma = new mod.PrismaClient({
      datasources: { db: { url } },
      log: [],
    });
    await prisma.$queryRaw`SELECT 1`;
    const userCount = await prisma.user.count();
    return { ok: true, userCount };
  } catch (err) {
    return {
      ok: false,
      code: typeof err?.code === "string" ? err.code : undefined,
      name: typeof err?.name === "string" ? err.name : "Error",
      message: String(err?.message ?? err).split("\n").slice(-3).join(" ").trim(),
    };
  } finally {
    if (prisma) {
      await prisma.$disconnect().catch(() => {});
    }
  }
}

async function checkDatabase({
  id,
  label,
  envKey,
  defaultPort,
  expectedProvider,
  clientRelPath,
  generateCmd,
  startHint,
  pushCmd,
}) {
  const rawUrl = getEnv(envKey);
  const info = parseDbUrl(rawUrl, defaultPort);
  const client = inspectGeneratedClient(clientRelPath);

  console.log(`\n[${label}]`);
  if (!info) {
    console.log(`  URL (${envKey}) : CHƯA CẤU HÌNH`);
    return { id, ready: false, reason: `Thiếu biến ${envKey}` };
  }
  if (info.invalid) {
    console.log(`  URL (${envKey}) : SAI ĐỊNH DẠNG`);
    return { id, ready: false, reason: `${envKey} sai định dạng URL` };
  }

  console.log(`  URL (${envKey}) : ${info.masked}`);
  if (id === "postgres" && info.port === 6543 && !info.hasPgbouncer) {
    console.log(
      "  CẢNH BÁO        : Đang dùng port 6543 (Transaction Pooler) nhưng thiếu ?pgbouncer=true",
    );
  }

  const clientMatches = client.exists && client.provider === expectedProvider;
  console.log(
    `  Prisma Client   : ${
      !client.exists
        ? `CHƯA GENERATE (chạy: ${generateCmd})`
        : clientMatches
          ? `OK (${client.provider} @ ${client.dir})`
          : `LỆCH PROVIDER (${client.provider} != ${expectedProvider}, chạy: ${generateCmd})`
    }`,
  );

  const tcp = await checkTcpPort(info.host, info.port);
  console.log(
    `  Port ${info.host}:${info.port} : ${
      tcp.ok ? "MỞ (server đang chạy)" : `KHÔNG KẾT NỐI ĐƯỢC (${tcp.reason})`
    }`,
  );
  if (!tcp.ok) {
    console.log(`  Gợi ý sửa       : ${startHint}`);
    return {
      id,
      ready: false,
      reason: `Không kết nối được ${info.host}:${info.port} (${tcp.reason})`,
    };
  }

  if (!clientMatches) {
    console.log(`  Gợi ý sửa       : Chạy "${generateCmd}"`);
    return { id, ready: false, reason: `Prisma client chưa sẵn sàng (${generateCmd})` };
  }

  const query = await testPrismaQuery(clientRelPath, rawUrl);
  if (query.ok) {
    console.log(`  Truy vấn thử    : OK (SELECT 1 thành công, bảng User có ${query.userCount} dòng)`);
    return { id, ready: true, userCount: query.userCount };
  }

  console.log(
    `  Truy vấn thử    : LỖI (${query.code ?? query.name}) ${query.message}`,
  );
  if (query.code === "P2021" || query.code === "P2022") {
    console.log(`  Gợi ý sửa       : Schema chưa đồng bộ. Chạy "${pushCmd}"`);
  } else if (query.code === "P1000" || query.code === "P1010") {
    console.log(`  Gợi ý sửa       : Kiểm tra user/password trong ${envKey}`);
  }
  return { id, ready: false, reason: `Lỗi truy vấn (${query.code ?? query.name})` };
}

async function main() {
  const rawProvider = getEnv("DB_PROVIDER").trim().toLowerCase();
  const valid = !rawProvider || ["postgres", "postgresql", "mysql"].includes(rawProvider);
  const activeProvider = rawProvider === "mysql" ? "mysql" : "postgres";

  console.log("=== KIỂM TRA TRẠNG THÁI DATABASE (DUAL-DB) ===");
  console.log(
    `DB_PROVIDER hiện tại : ${
      rawProvider ? `"${rawProvider}"` : '(chưa đặt → mặc định "postgres")'
    }${valid ? ` -> Backend sẽ dùng: ${activeProvider.toUpperCase()}` : " -> GIÁ TRỊ KHÔNG HỢP LỆ!"}`,
  );

  const pgStatus = await checkDatabase({
    id: "postgres",
    label: "PostgreSQL (Default / Docker / Supabase)",
    envKey: "DATABASE_URL",
    defaultPort: 5432,
    expectedProvider: "postgresql",
    clientRelPath: "node_modules/.prisma/client",
    generateCmd: "npm run db:generate",
    startHint: "Bật Docker Desktop rồi chạy: docker compose up -d (từ thư mục gốc)",
    pushCmd: "npm run db:push",
  });

  const mysqlStatus = await checkDatabase({
    id: "mysql",
    label: "MySQL (Backup / XAMPP local)",
    envKey: "MYSQL_DATABASE_URL",
    defaultPort: 3306,
    expectedProvider: "mysql",
    clientRelPath: "node_modules/.prisma/mysql-client",
    generateCmd: "npm run db:mysql:generate",
    startHint: "Mở XAMPP Control Panel và bấm Start ở dòng MySQL",
    pushCmd: "npm run db:mysql:push",
  });

  const active = activeProvider === "mysql" ? mysqlStatus : pgStatus;
  const other = activeProvider === "mysql" ? pgStatus : mysqlStatus;

  console.log("\n=== TÓM TẮT ===");
  if (!valid) {
    console.log(
      `BLOCKED: DB_PROVIDER="${rawProvider}" không hợp lệ. Chỉ dùng "postgres" hoặc "mysql".`,
    );
    process.exitCode = 1;
    return;
  }

  if (active.ready) {
    console.log(
      `READY: Backend đang dùng "${activeProvider}" và kết nối OK (${active.userCount} user).`,
    );
  } else {
    console.log(
      `BLOCKED: Backend đang dùng "${activeProvider}" nhưng bị kẹt: ${active.reason}.`,
    );
    if (other.ready) {
      console.log(
        `GỢI Ý NHANH: "${other.id}" đang SẴN SÀNG (${other.userCount} user). Bạn có thể đổi DB_PROVIDER="${other.id}" trong backend/.env rồi khởi động lại "npm run dev".`,
      );
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[db:status ERROR]", err);
  process.exit(1);
});
