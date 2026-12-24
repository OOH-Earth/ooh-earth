const MAX_FILE_URL_LENGTH = 2048;
// Upper bound on views of one asset per scan (cost and payload bound).
export const MAX_SCAN_IMAGES = 6;

export const MULTI_VIEW_INSTRUCTION =
  'The attached images are DIFFERENT VIEWS OF ONE advertising asset, in order; the first image is the main (cover) view. ' +
  'Consider all of them together and return ONE report for that single asset. Do not return one report per image, ' +
  'and do not combine details from views that clearly show different assets.';
const MEDIA_HOST = 'media.base44.com';
// Base44's UploadFile integration returns files under this API host, which
// redirects to MEDIA_HOST — the redirect isn't followed here, so the API
// shape itself is allowlisted, scoped tightly to this app's own public files.
const API_HOST = 'base44.app';
const API_FILE_PATH = /^\/api\/apps\/([^/]+)\/files\/mp\/public\/([^/]+)\/[^/]+$/;

const isAuthenticated = (user: any) => !!user?.id;

export function validateMediaUrl(value: unknown, currentAppId?: string) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_FILE_URL_LENGTH) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const isHttps = url.protocol === 'https:';
  if (!isHttps || url.username || url.password) return false;
  if (url.hostname === MEDIA_HOST) return true;
  if (url.hostname === API_HOST) {
    if (!currentAppId) return false;
    const match = url.pathname.match(API_FILE_PATH);
    if (!match) return false;
    const [, routeAppId, fileAppId] = match;
    return routeAppId === currentAppId && fileAppId === currentAppId;
  }
  return false;
}

type Dependencies = {
  createClientFromRequest: (req: Request) => any;
  getEnv?: (name: string) => string | undefined;
};

export async function handleScanAd(
  req: Request,
  { createClientFromRequest, getEnv = (name) => Deno.env.get(name) }: Dependencies,
  detectionSchema: unknown,
  prompt: string,
) {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'POST only' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    let caller = null;
    try {
      caller = await base44.auth.me();
    } catch {
      caller = null;
    }
    if (!isAuthenticated(caller)) {
      return Response.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const appId = getEnv('BASE44_APP_ID');
    // `file_urls` (views of one asset, cover first) wins; legacy single-image
    // clients keep sending `file_url`.
    let urls: unknown[];
    if (body.file_urls !== undefined) {
      if (!Array.isArray(body.file_urls) || body.file_urls.length === 0) {
        return Response.json({ error: 'file_urls must be a non-empty array' }, { status: 400 });
      }
      if (body.file_urls.length > MAX_SCAN_IMAGES) {
        return Response.json(
          { error: `file_urls accepts at most ${MAX_SCAN_IMAGES} images` },
          { status: 400 },
        );
      }
      if (new Set(body.file_urls).size !== body.file_urls.length) {
        return Response.json({ error: 'file_urls must not contain duplicates' }, { status: 400 });
      }
      urls = body.file_urls;
    } else {
      urls = [body.file_url];
    }
    const badIndex = urls.findIndex((u) => !validateMediaUrl(u, appId));
    if (badIndex !== -1) {
      const field = body.file_urls !== undefined ? `file_urls[${badIndex}]` : 'file_url';
      return Response.json(
        { error: `${field} must be an HTTPS Base44 media image URL` },
        { status: 400 },
      );
    }

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: urls.length > 1 ? `${prompt}\n\n${MULTI_VIEW_INSTRUCTION}` : prompt,
      file_urls: urls,
      model: 'claude_sonnet_4_6',
      response_json_schema: detectionSchema,
    });
    // Number of images handed to the model in this one request. The integration does
    // not report per-image use, so this is 'submitted', not a claim about what it used.
    return Response.json({ detection: result, images_submitted: urls.length });
  } catch (error) {
    console.error('scanAd error:', error instanceof Error ? error.message : 'unknown');
    return Response.json({ error: 'Scan unavailable' }, { status: 502 });
  }
}
