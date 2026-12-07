/** @type {import('next').NextConfig} */
const headers = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
// ponytail: no CSP (Next inline scripts need nonces); add one if the dashboard ever renders user HTML.
export default { outputFileTracingRoot: import.meta.dirname, reactStrictMode: true, poweredByHeader: false, serverExternalPackages: ["@prisma/client"], headers: async () => [{ source: "/(.*)", headers }] };
