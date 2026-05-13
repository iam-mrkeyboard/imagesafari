import type { APIRoute } from 'astro';

export const prerender = false;

function getEnv(locals: any) {
  const sources: Record<string, any> = {
    'locals.runtime.env': (locals as any)?.runtime?.env,
    'process.env': process?.env,
    'import.meta.env': import.meta?.env,
  };
  const all: Record<string, string> = {};
  const found: string[] = [];
  for (const [src, obj] of Object.entries(sources)) {
    if (obj && typeof obj.GITHUB_CLIENT_ID === 'string' && obj.GITHUB_CLIENT_ID) {
      all.GITHUB_CLIENT_ID = obj.GITHUB_CLIENT_ID;
      all.GITHUB_CLIENT_SECRET = obj.GITHUB_CLIENT_SECRET ?? '';
      found.push(src);
    }
  }
  return { ...all, _sources: found };
}

export const GET: APIRoute = async ({ url, locals }) => {
  try {
    const { _sources, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = getEnv(locals);

    if (!GITHUB_CLIENT_ID) {
      return new Response(
        `<!doctype html><html><body>
          <h2>OAuth Configuration Error</h2>
          <p>GITHUB_CLIENT_ID is not set.</p>
          <p>Sources tried: ${_sources.join(', ') || 'none'}</p>
          <p>Please set <code>GITHUB_CLIENT_ID</code> and <code>GITHUB_CLIENT_SECRET</code>
          in Cloudflare dashboard (Workers → imagesafari → Settings → Variables).</p>
        </body></html>`,
        { status: 500, headers: { 'Content-Type': 'text/html;charset=utf-8' } }
      );
    }

    const code = url.searchParams.get('code');

    if (!code) {
      const redirectUri = `${url.origin}/api/auth`;
      const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${redirectUri}&scope=repo,user&response_type=code`;
      return Response.redirect(githubAuthUrl, 302);
    }

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: GITHUB_CLIENT_ID,
        client_secret: GITHUB_CLIENT_SECRET,
        code,
      }),
    });

    const data = await tokenRes.json();

    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Authenticating...</title></head>
<body>
  <script>
    (function() {
      var data = ${JSON.stringify(JSON.stringify(data))};
      var parsed = JSON.parse(data);
      if (parsed.access_token) {
        var msg = { type: 'authorization', token: parsed.access_token, provider: 'github' };
        window.opener.postMessage(msg, '${url.origin}');
        window.close();
      } else {
        document.body.innerHTML = '<p>Authentication failed: ' + (parsed.error_description || parsed.error) + '</p>';
      }
    })();
  </script>
</body>
</html>`;

    return new Response(html, {
      headers: { 'Content-Type': 'text/html' },
    });
  } catch (err: any) {
    return new Response(
      `<!doctype html><html><body>
        <h2>Auth Handler Error</h2>
        <pre>${err?.message || err || 'Unknown error'}</pre>
        <pre>${err?.stack || ''}</pre>
      </body></html>`,
      { status: 500, headers: { 'Content-Type': 'text/html;charset=utf-8' } }
    );
  }
};
