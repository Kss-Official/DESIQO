import type { MetadataRoute } from "next";

/**
 * Allows crawlers (including Meta/Facebook) to access the public legal routes
 * while disallowing private application and API routes.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/data-deletion", "/privacy-policy", "/terms-and-conditions"],
      disallow: ["/dashboard", "/admin", "/onboarding", "/api"],
    },
  };
}
