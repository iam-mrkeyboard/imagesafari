import type { APIRoute } from 'astro';

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  const env = (locals as any).runtime?.env ?? {};
  const GITHUB_CLIENT_ID = env.GITHUB_CLIENT_ID ?? '';
  const GITHUB_CLIENT_SECRET = env.GITHUB_CLIENT_SECRET ?? '';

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
};
