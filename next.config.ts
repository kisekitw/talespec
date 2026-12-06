import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The facilitator reads its method from .github/skills at runtime; ship those files with the route.
  outputFileTracingIncludes: {
    "/api/facilitate": ["./.github/skills/**/*"],
  },
};

export default nextConfig;
