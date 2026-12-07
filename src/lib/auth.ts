import "server-only";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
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

      const accessTokenEncrypted = account.access_token
        ? encryptToken(account.access_token)
        : undefined;
      const refreshTokenEncrypted = account.refresh_token
        ? encryptToken(account.refresh_token)
        : undefined;

      await prisma.user.upsert({
        where: { email: user.email },
        create: {
          email: user.email,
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
      });

      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user?.email) {
        const accountUser = await prisma.user.findUnique({
          where: { email: user.email },
          select: { id: true, name: true },
        });

        token.userId = accountUser?.id;
        if (accountUser?.name) token.name = accountUser.name;
      } else if (trigger === "update" && typeof token.userId === "string") {
        const accountUser = await prisma.user.findUnique({
          where: { id: token.userId },
          select: { name: true },
        });
        if (accountUser?.name) token.name = accountUser.name;
      }

      return token;
    },
    async session({ session, token }) {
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