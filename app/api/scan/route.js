import { parseStringPromise } from "xml2js";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const handle = searchParams.get("handle");

  if (!handle) {
    return Response.json({ error: "Missing handle" }, { status: 400 });
  }

  try {
    const rssUrl = `https://nitter.net/${handle}/rss`;

    const r = await fetch(rssUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    if (!r.ok) {
      return Response.json({ error: "RSS failed" }, { status: 500 });
    }

    const xml = await r.text();
    const parsed = await parseStringPromise(xml);

    const items = parsed?.rss?.channel?.[0]?.item || [];

    const tweets = items
      .slice(0, 6)
      .map((i) => i.description?.[0]?.replace(/<[^>]+>/g, "").trim())
      .filter(Boolean);

    return Response.json(tweets);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
