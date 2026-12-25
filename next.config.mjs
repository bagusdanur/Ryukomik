/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {},

  // distDir bisa diarahkan lewat env supaya bisa build ke folder terpisah
  // TANPA menghentikan situs yang sedang jalan (lalu di-swap).
  // Default tetap ".next" => perilaku normal tidak berubah.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    optimizePackageImports: ['react-icons', 'date-fns', 'swiper'],
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },

  compress: true,

  ...(process.env.ANALYZE === "true" && {
    webpack: (config, { isServer }) => {
      if (isServer) {
        config.optimization = {
          ...config.optimization,
          minimize: true,
        };
      }
      return config;
    },
  }),

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/komik/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/chapter/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/:path*.rsc",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=60, stale-while-revalidate=300",
          },
          {
            key: "Vary",
            value: "RSC, Next-Router-State-Tree, Next-Router-Prefetch",
          },
        ],
      },
      {
        source: "/:path*.(png|jpg|jpeg|webp|gif|svg|ico|avif|css|js|woff|woff2)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/games/arena/:path*.(js|css)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, s-maxage=60, must-revalidate",
          },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      ...[
        "/dashboard/:path*",
        "/setting/:path*",
        "/komunitas/:path*",
        "/files/:path*",
        "/bookmark/:path*",
        "/history/:path*",
        "/premium/:path*",
        "/premium-pay/:path*",
        "/auth/:path*",
        "/u/:path*",
        "/api/comment-like",
        "/api/reactions",
        "/api/xp/:path*",
      ].map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, proxy-revalidate",
          },
          {
            key: "Pragma",
            value: "no-cache",
          },
          {
            key: "Expires",
            value: "0",
          },
        ],
      })),
      ...[
        "/search",
        "/bookmark/:path*",
        "/history/:path*",
        "/komunitas/:path*",
        "/files/:path*",
        "/setting/:path*",
        "/settings/:path*",
        "/login/:path*",
        "/register/:path*",
        "/auth/:path*",
        "/dashboard/:path*",
        "/social-settings/:path*",
        "/social-controls/:path*",
        "/social-moderation/:path*",
        "/preview/:path*",
      ].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      })),
      // ✅ SW tidak di-cache lama
      {
        source: '/chapter/project/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0' }, { key: 'CDN-Cache-Control', value: 'no-store' }],
      },
      {
        source: '/komik/project/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, s-maxage=15' }],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Pragma",
            value: "no-cache",
          },
        ],
      },
    ];
  },

  serverExternalPackages: ["cheerio", "pg", "@aws-sdk/client-s3", "@aws-sdk/s3-request-presigner"],
};

export default nextConfig;
