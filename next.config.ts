import { resolve } from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  webpack(config) {
    config.module.rules.push({
      test: /next\/dist\/compiled\/react-dom\/cjs\/react-dom-client\.(production|development)\.js$/,
      loader: resolve("scripts/next-react-loader.cjs"),
    });
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), geolocation=(), microphone=(self)",
          },
        ],
      },
      {
        // A changed picture or font needs a new file name: browsers keep the old one this long.
        source: "/:folder(img|fonts)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
};

export default nextConfig;
