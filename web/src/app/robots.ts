import type { MetadataRoute } from "next";
import { getBasicAuthConfig } from "@/lib/basic-auth";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  if (getBasicAuthConfig()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${env.webUrl}/sitemap.xml`,
  };
}
