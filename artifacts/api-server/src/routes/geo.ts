import { Router, type IRouter } from "express";

const router: IRouter = Router();

// Reverse geocode lat/lng → city, state
router.get("/geo/reverse", async (req, res): Promise<void> => {
  const { lat, lng } = req.query as { lat?: string; lng?: string };

  if (!lat || !lng || isNaN(Number(lat)) || isNaN(Number(lng))) {
    res.status(400).json({ error: "lat and lng query params required" });
    return;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const response = await fetch(url, {
      headers: { "User-Agent": "GapIntel-FieldApp/1.0 (agricultural data collection)" },
    });

    if (!response.ok) throw new Error(`Nominatim ${response.status}`);

    const data = (await response.json()) as any;
    const addr = data?.address ?? {};
    const city =
      addr.city || addr.town || addr.village || addr.hamlet || addr.county || "";
    const state = addr.state || "";

    res.json({ city, state });
  } catch (err) {
    console.error("Reverse geocode error:", err);
    res.status(502).json({ error: "Geocoding unavailable" });
  }
});

// Query SSURGO Soil Data Access for surface soil texture at lat/lng
router.get("/geo/soil", async (req, res): Promise<void> => {
  const { lat, lng } = req.query as { lat?: string; lng?: string };

  if (!lat || !lng || isNaN(Number(lat)) || isNaN(Number(lng))) {
    res.status(400).json({ error: "lat and lng query params required" });
    return;
  }

  // WKT uses lon lat order
  const wkt = `point(${lng} ${lat})`;

  // Surface horizon (hzdept_r = 0) texture, dominant component first
  const query = `
SELECT TOP 1 t.texdesc AS texture
FROM mapunit mu
INNER JOIN component c ON mu.mukey = c.mukey AND c.majcompflag = 'Yes'
INNER JOIN chorizon ch ON c.cokey = ch.cokey
INNER JOIN chtexturegrp ctg ON ch.chkey = ctg.chkey AND ctg.rvindicator = 'Yes'
INNER JOIN chtexture ct ON ctg.chtgkey = ct.chtgkey
INNER JOIN txttbl t ON ct.texture = t.texture
WHERE mu.mukey IN (
  SELECT * FROM SDA_Get_Mukey_from_intersection_with_WktWgs84('${wkt}')
)
ORDER BY ch.hzdept_r ASC, c.comppct_r DESC
`.trim();

  try {
    const body = new URLSearchParams({ query, format: "JSON" });
    const response = await fetch(
      "https://SDMDataAccess.sc.egov.usda.gov/Tabular/SDMTabularService/post.rest",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) throw new Error(`SDA ${response.status}`);

    const data = (await response.json()) as any;
    const texture = data?.Table?.[0]?.[0] ?? null;

    res.json({ texture });
  } catch (err) {
    console.error("SSURGO error:", err);
    res.status(502).json({ error: "Soil data unavailable" });
  }
});

export default router;
