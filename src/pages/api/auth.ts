import type { APIRoute } from 'astro';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  try {
    const mod = await import('cloudflare:workers');
    const cfEnv: Record<string, string> = (mod as any).env ?? {};
    const GITHUB_CLIENT_ID = cfEnv.GITHUB_CLIENT_ID || process.env.GITHUB_CLIENT_ID || '';
    const GITHUB_CLIENT_SECRET = cfEnv.GITHUB_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET || '';

    if (!GITHUB_CLIENT_ID) {
      const keys = Object.keys(cfEnv).join(', ');
      return new Response(
        `<!doctype html><html><body>
          <h2>OAuth Configuration Error</h2>
          <p>GITHUB_CLIENT_ID is not set.</p>
          <p>Found env keys: ${keys || '(none)'}</p>
          <p>Set <code>GITHUB_CLIENT_ID</code> and <code>GITHUB_CLIENT_SECRET</code>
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
