import "server-only";
import { NextRequest, NextResponse } from "next/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 1024 * 1024;

function visitorHeaders(request: NextRequest): Record<string, string> {
  return {
    "User-Agent": request.headers.get("User-Agent") ?? "",
    ...(request.headers.get("x-umami-cache") ? { "x-umami-cache": request.headers.get("x-umami-cache") as string } : {}),
    "X-Forwarded-For":
      request.headers.get("x-forwarded-for") ??
      request.headers.get("x-real-ip") ??
      "",
  };
}

async function readBodyWithLimit(
  request: NextRequest,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return null;
    }
  }

  if (!request.body) {
    return new Uint8Array(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const internalUrl = process.env.UMAMI_INTERNAL_URL?.replace(/\/+$/, "");

  if (segments.length === 1 && segments[0] === "recorder.js") {
    if (!internalUrl) {
      return new NextResponse("", {
        status: 200,
        headers: { "Content-Type": "application/javascript" },
      });
    }

    try {
      const res = await fetch(`${internalUrl}/recorder.js`, {
        next: { revalidate: 3600 },
      });
      if (!res.ok) {
        return new NextResponse("", {
          status: 200,
          headers: { "Content-Type": "application/javascript" },
        });
      }
      const text = await res.text();
      return new NextResponse(text, {
        status: 200,
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch {
      return new NextResponse("", {
        status: 200,
        headers: { "Content-Type": "application/javascript" },
      });
    }
  }

  if (
    segments.length === 4 &&
    segments[0] === "api" &&
    segments[1] === "websites" &&
    UUID_RE.test(segments[2]) &&
    segments[3] === "recorder"
  ) {
    if (!internalUrl) {
      return NextResponse.json({ enabled: false });
    }

    try {
      const res = await fetch(
        `${internalUrl}/api/websites/${segments[2]}/recorder`,
        {
          method: "GET",
          headers: visitorHeaders(request),
          cache: "no-store",
        },
      );
      return new NextResponse(res.body, {
        status: res.status,
        headers: {
          "Content-Type":
            res.headers.get("Content-Type") ?? "application/json",
        },
      });
    } catch {
      return NextResponse.json({ enabled: false });
    }
  }

  return new NextResponse(null, { status: 404 });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;

  if (
    segments.length !== 2 ||
    segments[0] !== "api" ||
    segments[1] !== "record"
  ) {
    return new NextResponse(null, { status: 404 });
  }

  const bytes = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (bytes === null) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  const internalUrl = process.env.UMAMI_INTERNAL_URL?.replace(/\/+$/, "");
  if (!internalUrl) {
    return NextResponse.json({ ok: true });
  }

  try {
    const res = await fetch(`${internalUrl}/api/record`, {
      method: "POST",
      headers: {
        "Content-Type":
          request.headers.get("Content-Type") ?? "application/json",
        ...visitorHeaders(request),
      },
      body: new TextDecoder().decode(bytes),
    });
    return new NextResponse(res.body, { status: res.status });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
