export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const u = searchParams.get("u");

  const r = await fetch(`https://unavatar.io/x/${u}`);
  const b = await r.arrayBuffer();

  return new Response(b, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}
