/**
 * Yandex Webmaster verification file. Served by a route so Cloudflare Assets
 * html_handling does not 307 /yandex_….html to the extensionless path.
 */
export function GET() {
  const body = `<html>
    <head>
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
    </head>
    <body>Verification: e8174cc7826d45ac</body>
</html>
`;
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=UTF-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
