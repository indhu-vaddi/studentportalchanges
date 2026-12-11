import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import connectDB from "./config/db.js";
import seedConfiguredSuperAdmins from "./services/seedSuperAdmins.js";
import { materialDirectory, uniqueStoredName } from "./controllers/courseMaterialController.js";
import { matchRoute } from "./routes.js";

let initialization;
async function initializeServer() {
  if (!initialization) {
    initialization = (async () => {
      await connectDB();
      await seedConfiguredSuperAdmins();
    })().catch((error) => { initialization = undefined; throw error; });
  }
  return initialization;
}

function makeResponseState() {
  return {
    statusCode: 200,
    data: undefined,
    file: undefined,
    sent: false,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.data = data; this.sent = true; return this; },
    async download(filePath, fileName) {
      this.file = { bytes: await readFile(filePath), fileName };
      this.sent = true;
      return this;
    },
  };
}

export async function createControllerRequest(request, params = {}) {
  let body = {};
  let uploadedFile;
  const contentType = request.headers.get("content-type") || "";

  if (request.method !== "GET" && request.method !== "HEAD" && contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("pdf");
    if (!(file instanceof File)) throw Object.assign(new Error("Select a PDF file"), { status: 400 });
    if (file.size > 10 * 1024 * 1024) throw Object.assign(new Error("PDF must be 10 MB or smaller"), { status: 413 });
    if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) throw Object.assign(new Error("Only PDF files are allowed"), { status: 400 });
    uploadedFile = file;
    for (const [key, value] of form.entries()) if (key !== "pdf" && typeof value === "string") body[key] = value;
  } else if (request.method !== "GET" && request.method !== "HEAD" && contentType.includes("application/json")) {
    const text = await request.text();
    if (text.length > 24 * 1024) throw Object.assign(new Error("Request body must be 24 KB or smaller"), { status: 413 });
    if (text) {
      try { body = JSON.parse(text); }
      catch { throw Object.assign(new Error("Request body must be valid JSON"), { status: 400 }); }
    }
  }

  const url = new URL(request.url);
  const query = Object.fromEntries(url.searchParams.entries());
  const headers = Object.fromEntries(request.headers.entries());
  return {
    adapted: { method: request.method, originalUrl: url.pathname + url.search, headers, query, params, body, user: undefined, file: undefined },
    uploadedFile,
  };
}

export async function runMiddlewareChain(middleware, req, res) {
  for (const item of middleware) {
    let didContinue = false;
    let continueChain;
    const continued = new Promise((resolve) => { continueChain = resolve; });
    try {
      const returned = item(req, res, (error) => {
        if (error) { res.status(error.statusCode || 500).json({ message: error.message || "Request failed" }); return; }
        didContinue = true;
        continueChain();
      });
      await Promise.resolve(returned);
      if (didContinue) await continued;
    } catch (error) {
      console.error("[next-api] Middleware failed", error);
      res.status(500).json({ message: "Internal server error" });
    }
    if (!didContinue || res.sent) return false;
  }
  return true;
}

function toResponse(res) {
  if (res.file) {
    const safeName = String(res.file.fileName || "class-material.pdf").replace(/[\r\n"\\]/g, "_");
    return new Response(res.file.bytes, {
      status: res.statusCode,
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${safeName}"`, "Cache-Control": "private, no-store" },
    });
  }
  return NextResponse.json(res.data ?? { message: "Request completed" }, { status: res.statusCode });
}

export async function handleApiRequest(request) {
  try {
    await initializeServer();
    const url = new URL(request.url);
    if (url.pathname === "/api/health") return NextResponse.json({ status: "ok" });
    if (url.pathname === "/api/live/stream" && request.method === "GET") {
      return await handleLiveStream(request);
    }

    const matched = matchRoute(request.method, url.pathname);
    if (!matched) return NextResponse.json({ message: "Route not found" }, { status: 404 });
    const { route, params } = matched;
    const { adapted, uploadedFile } = await createControllerRequest(request, params);
    const res = makeResponseState();
    if (!await runMiddlewareChain(route.middleware, adapted, res)) return toResponse(res);

    if (uploadedFile) {
      await mkdir(materialDirectory, { recursive: true });
      const filename = uniqueStoredName();
      const filePath = path.join(materialDirectory, filename);
      const bytes = Buffer.from(await uploadedFile.arrayBuffer());
      await writeFile(filePath, bytes, { flag: "wx" });
      adapted.file = { path: filePath, filename, originalname: path.basename(uploadedFile.name), size: bytes.byteLength };
    }

    await route.handler(adapted, res);
    return toResponse(res);
  } catch (error) {
    if (error.status) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("[next-api] Request failed", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

async function handleLiveStream(request) {
  const { adapted } = await createControllerRequest(request);
  const authResponse = makeResponseState();
  const { protect } = await import("./middleware/authMiddleware.js");
  const { platformAccess } = await import("./middleware/platformAccess.js");
  if (!await runMiddlewareChain([protect, platformAccess()], adapted, authResponse)) return toResponse(authResponse);

  const { changeConnectedCount, emitPortalEvent, liveEvents } = await import("./services/liveEvents.js");
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (event) => {
        try { controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`)); }
        catch { cleanup(); }
      };
      controller.enqueue(encoder.encode(`event: connected\ndata: ${JSON.stringify({ at: new Date().toISOString() })}\n\n`));
      changeConnectedCount(1);
      emitPortalEvent("system:connections", {});
      liveEvents.on("portal", send);
      const heartbeat = setInterval(() => {
        try { controller.enqueue(encoder.encode(": heartbeat\n\n")); }
        catch { cleanup(); }
      }, 25000);
      let closed = false;
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        liveEvents.off("portal", send);
        changeConnectedCount(-1);
        emitPortalEvent("system:connections", {});
        try { controller.close(); } catch {}
      };
      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
}
