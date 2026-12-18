import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/login",
  publicRoutes: [
    "/",
    "/login",
    "/pricing",
    "/privacy-policy",
    "/terms-and-conditions",
    "/data-deletion",
    "/api",
    "/images",
  ],
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|robots.txt).*)",
  ],
};
