// Cloudflare Worker that serves the static POCKET AI site from Worker Assets.
// Handles clean URLs, canonical redirects, 404s and security headers.

const PAGES = new Set([
  '/features',
  '/download',
  '/changelog',
  '/documentation',
  '/privacy',
  '/about',
]);

const IMMUTABLE_PREFIX = '/assets/';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://static.cloudflareinsights.com; font-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

function withHeaders(response, extra = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function redirect(location) {
  return withHeaders(
    new Response(null, {
      status: 301,
      headers: {Location: location, 'Cache-Control': 'public, max-age=3600'},
    }),
  );
}

async function fetchAsset(request, env, pathname) {
  // Cloudflare Worker Assets use auto-trailing-slash HTML handling: a direct
  // request for /features/index.html or /index.html answers with a 307 to the
  // clean directory URL. Follow that redirect inside the Worker so the public
  // URL stays clean without a redirect loop for the visitor.
  const base = new URL(request.url);
  let current = pathname;

  for (let hop = 0; hop < 4; hop += 1) {
    const target = new URL(base.toString());
    target.pathname = current;
    target.search = '';
    const assetResponse = await env.ASSETS.fetch(
      new Request(target.toString(), {
        method: request.method,
        headers: request.headers,
        redirect: 'manual',
      }),
    );

    if (assetResponse.status >= 300 && assetResponse.status < 400) {
      const location = assetResponse.headers.get('Location');
      if (!location) {
        return assetResponse;
      }
      const next = new URL(location, target);
      if (next.origin !== target.origin) {
        return assetResponse;
      }
      current = next.pathname;
      continue;
    }

    return assetResponse;
  }

  return new Response('Asset redirect loop', {status: 508});
}

async function notFound(request, env, url) {
  const asset = await fetchAsset(request, env, '/404.html');
  if (!asset.ok) {
    return withHeaders(
      new Response('404 — Page not found', {
        status: 404,
        headers: {'Content-Type': 'text/plain; charset=utf-8'},
      }),
      {'Cache-Control': 'no-store'},
    );
  }
  return withHeaders(new Response(asset.body, {status: 404}), {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
}

function cacheControlFor(pathname, isHtml) {
  if (pathname.startsWith(IMMUTABLE_PREFIX)) {
    return 'public, max-age=31536000, immutable';
  }
  if (isHtml) {
    return 'public, max-age=0, must-revalidate';
  }
  if (pathname.startsWith('/screenshots/')) {
    return 'public, max-age=604800';
  }
  return 'public, max-age=86400';
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return withHeaders(
        new Response('Method Not Allowed', {
          status: 405,
          headers: {Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8'},
        }),
      );
    }

    const url = new URL(request.url);
    let pathname = url.pathname;

    // Never serve source maps or dotfiles even if one slips into dist.
    if (pathname.endsWith('.map') || /\/\.[^/]+/.test(pathname)) {
      return notFound(request, env, url);
    }

    // Canonical redirects: strip /index.html and trailing slash from pages.
    if (pathname === '/index.html') {
      return redirect('/' + url.search);
    }
    if (pathname.endsWith('/index.html')) {
      const clean = pathname.slice(0, -'/index.html'.length);
      return redirect(clean + url.search);
    }
    if (pathname !== '/' && pathname.endsWith('/')) {
      const clean = pathname.replace(/\/+$/, '');
      if (PAGES.has(clean)) {
        return redirect(clean + url.search);
      }
    }

    // Direct 404.html requests always return status 404.
    if (pathname === '/404.html') {
      return notFound(request, env, url);
    }

    let assetPath = pathname;
    let isPageRequest = false;

    if (pathname === '/') {
      assetPath = '/index.html';
      isPageRequest = true;
    } else if (PAGES.has(pathname)) {
      assetPath = `${pathname}/index.html`;
      isPageRequest = true;
    }

    const hasExtension = /\.[a-zA-Z0-9]+$/.test(pathname);

    if (!isPageRequest && !hasExtension) {
      return notFound(request, env, url);
    }

    const asset = await fetchAsset(request, env, assetPath);

    if (asset.status === 404) {
      return notFound(request, env, url);
    }

    if (!isPageRequest && !asset.ok) {
      return withHeaders(asset, {'Cache-Control': 'no-store'});
    }

    if (!isPageRequest && pathname.startsWith(IMMUTABLE_PREFIX) && !asset.ok) {
      return notFound(request, env, url);
    }

    const contentType = asset.headers.get('Content-Type') || '';
    const isHtml =
      isPageRequest || contentType.toLowerCase().includes('text/html');

    return withHeaders(asset, {
      'Cache-Control': cacheControlFor(pathname, isHtml),
    });
  },
};
