import "server-only";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { withAuthDatabaseFallback } from "@/lib/auth-database-fallback";
import { encryptToken } from "@/lib/token-encryption";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      checks: ["pkce"],
      authorization: {
        params: {
          scope: [
            "openid",
            "email",
            "profile",
            "https://www.googleapis.com/auth/gmail.metadata",
            "https://www.googleapis.com/auth/gmail.send",
          ].join(" "),
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies: process.env.NODE_ENV === "production",
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.email) {
        return false;
      }
      const email = user.email;

      const accessTokenEncrypted = account.access_token
        ? encryptToken(account.access_token)
        : undefined;
      const refreshTokenEncrypted = account.refresh_token
        ? encryptToken(account.refresh_token)
        : undefined;

      await withAuthDatabaseFallback(
        () => prisma.user.upsert({
          where: { email },
          create: {
            email,
            name: user.name,
            googleSubject: account.providerAccountId,
            accessTokenEncrypted: accessTokenEncrypted ?? null,
            refreshTokenEncrypted: refreshTokenEncrypted ?? null,
            tokenExpiresAt: account.expires_at ? new Date(account.expires_at * 1000) : null,
          },
          update: {
            googleSubject: account.providerAccountId,
            ...(accessTokenEncrypted ? { accessTokenEncrypted } : {}),
            ...(refreshTokenEncrypted ? { refreshTokenEncrypted } : {}),
            ...(account.expires_at ? { tokenExpiresAt: new Date(account.expires_at * 1000) } : {}),
          },
        }),
        "Google user upsert",
      );

      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user?.email) {
        const email = user.email;
        token.email = email;
        if (typeof user.name === "string") token.name = user.name;
        if (typeof user.image === "string") token.picture = user.image;

        const accountUser = await withAuthDatabaseFallback(
          () => prisma.user.findUnique({
            where: { email },
            select: { id: true, name: true },
          }),
          "Google user lookup during sign-in",
        );

        token.userId = accountUser?.id;
        if (accountUser?.name) token.name = accountUser.name;
      } else if (trigger === "update" && typeof token.userId === "string") {
        const userId = token.userId;
        const accountUser = await withAuthDatabaseFallback(
          () => prisma.user.findUnique({
            where: { id: userId },
            select: { name: true },
          }),
          "User lookup during session update",
        );
        if (accountUser?.name) token.name = accountUser.name;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.email === "string") {
        session.user.email = token.email;
      }
      if (session.user && typeof token.userId === "string") {
        session.user.id = token.userId;
      }
      if (session.user && typeof token.name === "string") {
        session.user.name = token.name;
      }

      return session;
    },
  },
};