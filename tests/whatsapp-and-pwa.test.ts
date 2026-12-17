import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { GET as healthGet } from "@/app/api/health/route";
import {
  GET as whatsappWebhookGet,
  POST as whatsappWebhookPost,
} from "@/app/api/webhooks/whatsapp/route";

const ROOT = process.cwd();

test("Health endpoint returns SHARAN KATHA BOOK status ok", async () => {
  const res = await healthGet();
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; app: string };
  assert.equal(body.status, "ok");
  assert.equal(body.app, "SHARAN KATHA BOOK");
});

test("WhatsApp webhook GET verifies matching token and rejects mismatched token", async () => {
  const prevToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = "test_verify_token_123";

  try {
    const okReq = new Request(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test_verify_token_123&hub.challenge=998877"
    );
    const okRes = await whatsappWebhookGet(okReq);
    assert.equal(okRes.status, 200);
    assert.equal(await okRes.text(), "998877");

    const badReq = new Request(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=998877"
    );
    const badRes = await whatsappWebhookGet(badReq);
    assert.equal(badRes.status, 403);
  } finally {
    if (prevToken === undefined) {
      delete process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
    } else {
      process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = prevToken;
    }
  }
});

test("WhatsApp webhook POST enforces HMAC-SHA256 signature verification", async () => {
  const prevSecret = process.env.WHATSAPP_APP_SECRET;
  process.env.WHATSAPP_APP_SECRET = "super_secret_meta_app";

  try {
    const payload = JSON.stringify({ entry: [] });
    const sig =
      "sha256=" +
      crypto
        .createHmac("sha256", "super_secret_meta_app")
        .update(payload, "utf8")
        .digest("hex");

    const validReq = new Request("http://localhost:3000/api/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": sig,
      },
      body: payload,
    });
    const validRes = await whatsappWebhookPost(validReq);
    assert.equal(validRes.status, 200);

    const forgedReq = new Request("http://localhost:3000/api/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": "sha256=deadbeef",
      },
      body: payload,
    });
    const forgedRes = await whatsappWebhookPost(forgedReq);
    assert.equal(forgedRes.status, 401);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.WHATSAPP_APP_SECRET;
    } else {
      process.env.WHATSAPP_APP_SECRET = prevSecret;
    }
  }
});

test("Official logo and PWA manifest/service worker preserve brand integrity", () => {
  const logoPath = path.join(ROOT, "public", "brand", "sharan-katha-logo.png");
  assert.equal(fs.existsSync(logoPath), true);
  assert.ok(fs.statSync(logoPath).size > 100000);

  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, "public", "manifest.webmanifest"), "utf8")
  ) as { name: string; start_url: string; theme_color: string };
  assert.equal(manifest.name, "SHARAN KATHA BOOK");
  assert.equal(manifest.start_url, "/worker");
  assert.equal(manifest.theme_color, "#5C0A14");

  const swText = fs.readFileSync(path.join(ROOT, "public", "sw.js"), "utf8");
  assert.ok(swText.includes('url.pathname.startsWith("/api/")'));
  assert.ok(swText.includes("/offline"));
});
