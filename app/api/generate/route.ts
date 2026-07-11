import { NextRequest, NextResponse } from "next/server";

const MODEL = "@cf/black-forest-labs/flux-1-schnell";

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const prompt = String(body.prompt || "").trim();
  const width = Number(body.width) || 1024;
  const height = Number(body.height) || 1024;

  if (!accountId) return NextResponse.json({ error: "CLOUDFLARE_ACCOUNT_ID not configured" }, { status: 500 });
  if (!apiToken) return NextResponse.json({ error: "CLOUDFLARE_API_TOKEN not configured" }, { status: 500 });
  if (!prompt) return NextResponse.json({ error: "Prompt is required" }, { status: 400 });

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        prompt,
        num_steps: 4,
        width,
        height,
      }),
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed to reach Cloudflare API" }, { status: 502 });
  }

  if (!res.ok) {
    const messages: Record<number, string> = {
      400: "Bad request — check your prompt.",
      401: "Unauthorised — check your API token at dash.cloudflare.com.",
      403: "Forbidden — your API token may lack Workers AI permissions.",
      404: "Account not found — check your Account ID.",
      429: "Rate limit hit — you've exceeded 100,000 requests today.",
      500: "Cloudflare server error. Please try again.",
      503: "Cloudflare server error. Please try again.",
    };
    const fallback = messages[res.status] || `API error ${res.status}`;
    let detail = "";
    try {
      const errJson = await res.json();
      if (errJson?.errors?.[0]?.message) detail = errJson.errors[0].message;
    } catch {
      // ignore parse failure, use fallback
    }
    return NextResponse.json({ error: detail || fallback }, { status: res.status });
  }

  let data: any;
  try {
    data = await res.json();
  } catch {
    return NextResponse.json({ error: "Failed to parse API response" }, { status: 502 });
  }

  if (data?.errors?.length) {
    return NextResponse.json(
      { error: data.errors[0]?.message || "Unknown Cloudflare API error" },
      { status: 502 }
    );
  }

  const b64: string = data?.result?.image || "";
  if (!b64) {
    return NextResponse.json({ error: "No image data in API response" }, { status: 502 });
  }

  return NextResponse.json({ image: `data:image/jpeg;base64,${b64}` });
}
