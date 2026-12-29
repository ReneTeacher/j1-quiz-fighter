import { DurableObject } from "cloudflare:workers";
import hubCore from "../lib/hub-core.js";

const { createHubEngine } = hubCore;

export interface Env {
  ASSETS: Fetcher;
  QF_HUB: DurableObjectNamespace<QuizFighterHub>;
  TEACHER_USER?: string;
  TEACHER_PIN?: string;
  GUEST_DEMO_CODE?: string;
  VAULT_SECRET?: string;
  QF_REWARD_COOLDOWN_MS?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}

interface WsAttachment {
  id: string;
  playerName: string;
  teamMode: string;
  bossMode: boolean;
  bossIndex: number;
  accountToken: string | null;
  accountKey: string | null;
  accountName: string | null;
  isTeacher: boolean;
  teacherToken: string | null;
  isGuest: boolean;
  roomCode: string | null;
  side: number | null;
  blitzKey: string | null;
  padCode?: string | null;
  padRole?: string | null;
  padSide?: number | null;
}

interface DoClient {
  id: string;
  ws: WebSocket;
  closed: boolean;
  playerName: string;
  teamMode: string;
  bossMode: boolean;
  bossIndex: number;
  accountToken: string | null;
  accountKey: string | null;
  accountName: string | null;
  isTeacher: boolean;
  teacherToken: string | null;
  isGuest: boolean;
  roomCode: string | null;
  side: number | null;
  blitzKey: string | null;
  padCode?: string | null;
  padRole?: string | null;
  padSide?: number | null;
}

const REDIS_KEYS: Record<string, string> = {
  leaderboard: "qf_hall_of_fame_v1",
  accounts: "qf_accounts_v1",
  worldboss: "qf_worldboss_v1",
};

function serializeClientAttachment(client: DoClient): WsAttachment {
  return {
    id: client.id,
    playerName: client.playerName || "PLAYER",
    teamMode: client.teamMode || "1v1",
    bossMode: Boolean(client.bossMode),
    bossIndex: Number(client.bossIndex) || 0,
    accountToken: client.accountToken || null,
    accountKey: client.accountKey || null,
    accountName: client.accountName || null,
    isTeacher: Boolean(client.isTeacher),
    teacherToken: client.teacherToken || null,
    isGuest: Boolean(client.isGuest),
    roomCode: client.roomCode || null,
    side: client.side === 0 || client.side === 1 ? client.side : null,
    blitzKey: client.blitzKey || null,
    padCode: client.padCode || null,
    padRole: client.padRole || null,
    padSide: client.padSide === 0 || client.padSide === 1 ? client.padSide : null,
  };
}

function makeClientFromAttachment(ws: WebSocket, att: Partial<WsAttachment> | null): DoClient {
  return {
    id: (att && att.id) || crypto.randomUUID(),
    ws,
    closed: false,
    playerName: (att && att.playerName) || "PLAYER",
    teamMode: (att && att.teamMode) || "1v1",
    bossMode: Boolean(att && att.bossMode),
    bossIndex: Number(att && att.bossIndex) || 0,
    accountToken: (att && att.accountToken) || null,
    accountKey: (att && att.accountKey) || null,
    accountName: (att && att.accountName) || null,
    isTeacher: Boolean(att && att.isTeacher),
    teacherToken: (att && att.teacherToken) || null,
    isGuest: Boolean(att && att.isGuest),
    roomCode: (att && att.roomCode) || null,
    side: att && (att.side === 0 || att.side === 1) ? att.side : null,
    blitzKey: (att && att.blitzKey) || null,
    padCode: (att && att.padCode) || null,
    padRole: (att && att.padRole) || null,
    padSide: att && (att.padSide === 0 || att.padSide === 1) ? att.padSide : null,
  };
}

async function fetchUpstashKey(redisUrl: string, redisToken: string, key: string): Promise<unknown> {
  try {
    const resp = await fetch(`${redisUrl}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redisToken}` },
    });
    if (!resp.ok) return null;
    const body = (await resp.json()) as { result?: string };
    if (body && typeof body.result === "string" && body.result) {
      return JSON.parse(body.result);
    }
  } catch (_) {}
  return null;
}

export class QuizFighterHub extends DurableObject<Env> {
  private wsToClient = new Map<WebSocket, DoClient>();
  private localTimer: ReturnType<typeof setTimeout> | null = null;
  private scheduledAlarmAt = 0;
  private hub: ReturnType<typeof createHubEngine>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    // Zero-wake keepalive for idle lobby connections
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}')
    );

    const redisUrl = (env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
    const redisToken = env.UPSTASH_REDIS_REST_TOKEN || "";
    const hasUpstash = Boolean(redisUrl && redisToken);

    this.hub = createHubEngine({
      config: {
        teacherUser: env.TEACHER_USER || "Teacher",
        teacherPin: env.TEACHER_PIN || "J1TEACHER",
        guestDemoCode: env.GUEST_DEMO_CODE || "J1DEMO",
        vaultSecret: env.VAULT_SECRET || env.TEACHER_PIN || "J1TEACHER",
        rewardCooldownMs: env.QF_REWARD_COOLDOWN_MS,
        storageMode: hasUpstash ? "cloudflare_do_sqlite+upstash" : "cloudflare_do_sqlite",
      },
      sendJson: (client: DoClient, obj: unknown) => {
        if (!client || client.closed || !client.ws) return;
        try {
          client.ws.send(JSON.stringify(obj));
        } catch (_) {}
      },
      broadcastJson: (obj: unknown) => {
        const text = JSON.stringify(obj);
        for (const c of this.hub.clients as Set<DoClient>) {
          if (!c || c.closed || !c.ws) continue;
          try {
            c.ws.send(text);
          } catch (_) {}
        }
      },
      closeClient: (client: DoClient) => {
        try {
          if (client && client.ws) client.ws.close(1000, "Replaced");
        } catch (_) {}
      },
      saveStore: (kind: string, data: unknown) => {
        const json = JSON.stringify(data);
        this.ctx.storage.sql.exec(
          "INSERT OR REPLACE INTO kv_state (k, v, updated_at) VALUES (?, ?, ?)",
          kind,
          json,
          Date.now()
        );
        if (hasUpstash && REDIS_KEYS[kind]) {
          const redisKey = REDIS_KEYS[kind];
          this.ctx.waitUntil(
            fetch(`${redisUrl}/`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${redisToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(["SET", redisKey, json]),
            }).catch(() => {})
          );
        }
      },
      scheduleNextTimer: (deadlineMs: number) => {
        this.scheduleDeadline(deadlineMs);
      },
      onClientStateChanged: (client: DoClient) => {
        if (!client || !client.ws || client.closed) return;
        try {
          client.ws.serializeAttachment(serializeClientAttachment(client));
        } catch (_) {}
      },
    });

    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(
        "CREATE TABLE IF NOT EXISTS kv_state (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at INTEGER NOT NULL)"
      );

      const loaded: Record<string, unknown> = {};
      const cursor = this.ctx.storage.sql.exec<{ k: string; v: string }>(
        "SELECT k, v FROM kv_state"
      );
      for (const row of cursor) {
        try {
          loaded[row.k] = JSON.parse(row.v);
        } catch (_) {}
      }

      this.hub.hydrateState({
        leaderboard: loaded.leaderboard,
        accounts: loaded.accounts,
        worldboss: loaded.worldboss,
        runtimeSessions: loaded.runtime_sessions,
      });

      const health = this.hub.getHealthPayload();
      if (hasUpstash && health.accounts === 0 && health.matches === 0) {
        const [lbRemote, accRemote, wbRemote] = await Promise.all([
          fetchUpstashKey(redisUrl, redisToken, REDIS_KEYS.leaderboard),
          fetchUpstashKey(redisUrl, redisToken, REDIS_KEYS.accounts),
          fetchUpstashKey(redisUrl, redisToken, REDIS_KEYS.worldboss),
        ]);
        if (lbRemote) this.hub.applyRemoteLeaderboard(lbRemote, true);
        if (accRemote) this.hub.applyRemoteAccounts(accRemote, true);
        if (wbRemote) this.hub.applyRemoteWorldBoss(wbRemote, true);
      }

      for (const ws of this.ctx.getWebSockets()) {
        const att = ws.deserializeAttachment() as Partial<WsAttachment> | null;
        const client = makeClientFromAttachment(ws, att);
        this.wsToClient.set(ws, client);
        this.hub.rehydrateClient(client);
      }
    });
  }

  private scheduleDeadline(deadlineMs: number): void {
    if (!deadlineMs || deadlineMs <= 0) return;
    const target = Math.max(Date.now() + 50, deadlineMs);

    if (this.localTimer) {
      clearTimeout(this.localTimer);
      this.localTimer = null;
    }
    const delay = Math.max(20, target - Date.now());
    if (delay <= 30000) {
      this.localTimer = setTimeout(() => {
        this.localTimer = null;
        const next = this.hub.processTimers(Date.now());
        if (next) this.scheduleDeadline(next);
      }, delay);
    }

    if (!this.scheduledAlarmAt || target < this.scheduledAlarmAt) {
      this.scheduledAlarmAt = target;
      this.ctx.waitUntil(
        this.ctx.storage.setAlarm(target).catch(() => {})
      );
    }
  }

  private isAuthorizedTeacherRequest(request: Request, url: URL): boolean {
    const qTok = url.searchParams.get("token") || "";
    const hTok = request.headers.get("x-teacher-token") || "";
    const hPin = request.headers.get("x-teacher-pin") || "";
    return this.hub.isValidTeacherToken(qTok || hTok) || this.hub.isValidTeacherPin(hPin);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return new Response("Expected Upgrade: websocket", { status: 426 });
      }
      if (request.method !== "GET") {
        return new Response("Expected GET", { status: 400 });
      }
      const pair = new WebSocketPair();
      const [clientSide, serverSide] = Object.values(pair);
      this.ctx.acceptWebSocket(serverSide);

      const client = makeClientFromAttachment(serverSide, null);
      serverSide.serializeAttachment(serializeClientAttachment(client));
      this.wsToClient.set(serverSide, client);
      this.hub.onConnect(client);

      return new Response(null, { status: 101, webSocket: clientSide });
    }

    if (pathname === "/healthz") {
      return new Response(JSON.stringify(this.hub.getHealthPayload()), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache",
        },
      });
    }

    if (pathname === "/api/backup.json") {
      if (!this.isAuthorizedTeacherRequest(request, url)) {
        return new Response("403 Forbidden: Teacher login required to export backup JSON.", {
          status: 403,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      }
      return new Response(JSON.stringify(this.hub.getBackupPayload(), null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="quiz-fighter-backup.json"',
          "Cache-Control": "no-cache",
        },
      });
    }

    if (pathname === "/api/import-backup") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed: use POST.", {
          status: 405,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      }
      if (!this.isAuthorizedTeacherRequest(request, url)) {
        return new Response("403 Forbidden: Teacher login or PIN required to import backup JSON.", {
          status: 403,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      }
      const rawText = await request.text();
      if (rawText.length > 10 * 1024 * 1024) {
        return new Response(JSON.stringify({ ok: false, error: "Payload too large (max 10 MB)." }), {
          status: 413,
          headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        });
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch (_) {
        return new Response(JSON.stringify({ ok: false, error: "Malformed JSON body." }), {
          status: 400,
          headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        });
      }
      const mergeMode = url.searchParams.get("merge") === "1";
      const result = this.hub.importBackup(parsed, { mergeMode });
      return new Response(JSON.stringify(result), {
        status: result.ok ? 200 : 400,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
      });
    }

    if (pathname === "/api/leaderboard.csv") {
      const qTok = url.searchParams.get("token") || "";
      const hTok = request.headers.get("x-teacher-token") || "";
      if (!this.hub.isValidTeacherToken(qTok || hTok)) {
        return new Response("403 Forbidden: Teacher login required to download Hall of Fame CSV.", {
          status: 403,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      }
      return new Response(this.hub.buildLeaderboardCsv(), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="quiz-fighter-hall-of-fame.csv"',
          "Cache-Control": "no-cache",
        },
      });
    }

    if (pathname === "/api/students-report.csv") {
      const qTok = url.searchParams.get("token") || "";
      const hTok = request.headers.get("x-teacher-token") || "";
      if (!this.hub.isValidTeacherToken(qTok || hTok)) {
        return new Response("403 Forbidden: Teacher login required to download Student Diagnostic CSV.", {
          status: 403,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      }
      return new Response(this.hub.buildStudentsReportCsv(), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="j1_students_diagnostic_report.csv"',
          "Cache-Control": "no-cache",
        },
      });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    let client = this.wsToClient.get(ws);
    if (!client) {
      const att = ws.deserializeAttachment() as Partial<WsAttachment> | null;
      client = makeClientFromAttachment(ws, att);
      this.wsToClient.set(ws, client);
      this.hub.rehydrateClient(client);
    }
    const text = typeof message === "string" ? message : new TextDecoder().decode(message);
    if (text.length > 524288) {
      try { ws.close(1009, "Message too big"); } catch (_) {}
      this.wsToClient.delete(ws);
      this.hub.onDisconnect(client);
      return;
    }
    this.hub.onMessage(client, text);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const client = this.wsToClient.get(ws);
    this.wsToClient.delete(ws);
    if (client) {
      this.hub.onDisconnect(client);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const client = this.wsToClient.get(ws);
    this.wsToClient.delete(ws);
    if (client) {
      this.hub.onDisconnect(client);
    }
  }

  async alarm(): Promise<void> {
    this.scheduledAlarmAt = 0;
    if (this.localTimer) {
      clearTimeout(this.localTimer);
      this.localTimer = null;
    }
    const next = this.hub.processTimers(Date.now());
    if (next) {
      const target = Math.max(Date.now() + 50, next);
      this.scheduledAlarmAt = target;
      await this.ctx.storage.setAlarm(target);
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (
      url.pathname === "/ws" ||
      url.pathname === "/healthz" ||
      url.pathname.startsWith("/api/")
    ) {
      const id = env.QF_HUB.idFromName("main");
      const stub = env.QF_HUB.get(id);
      return stub.fetch(request);
    }

    if (url.pathname === "/studio/") {
      return Response.redirect(new URL("/studio", request.url).toString(), 302);
    }

    if (url.pathname === "/studio") {
      const studioUrl = new URL("/studio.html", request.url);
      const assetRes = await env.ASSETS.fetch(new Request(studioUrl.toString(), request));
      const headers = new Headers(assetRes.headers);
      headers.set("Cache-Control", "no-cache");
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    if (url.pathname.startsWith("/assets/") && /\.(png|jpe?g)$/i.test(url.pathname)) {
      const webpUrl = new URL(request.url);
      webpUrl.pathname = url.pathname.replace(/\.(png|jpe?g)$/i, ".webp");
      const assetRes = await env.ASSETS.fetch(new Request(webpUrl.toString(), request));
      if (assetRes.status < 400) {
        const headers = new Headers(assetRes.headers);
        headers.set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
        return new Response(assetRes.body, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers,
        });
      }
    }

    return new Response("Not found", { status: 404 });
  },
};
