import "server-only";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/token-encryption";

const useSecureCookies = process.env.NODE_ENV === "production";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      authorization: {
        params: {
          scope: [
            "openid",
            "email",
            "profile",
            "https://www.googleapis.com/auth/gmail.send",
            "https://www.googleapis.com/auth/gmail.readonly",
            "https://www.googleapis.com/auth/calendar.events",
          ].join(" "),
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies,
  cookies: {
    state: {
      name: `${useSecureCookies ? "__Secure-" : ""}next-auth.state`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        maxAge: 900,
      },
    },
    pkceCodeVerifier: {
      name: `${useSecureCookies ? "__Secure-" : ""}next-auth.pkce.code_verifier`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        maxAge: 900,
      },
    },
  },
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
          name: user.name,
          googleSubject: account.providerAccountId,
          ...(accessTokenEncrypted ? { accessTokenEncrypted } : {}),
          ...(refreshTokenEncrypted ? { refreshTokenEncrypted } : {}),
          ...(account.expires_at ? { tokenExpiresAt: new Date(account.expires_at * 1000) } : {}),
        },
      });

      return true;
    },
    async jwt({ token, user }) {
      if (user?.email) {
        const accountUser = await prisma.user.findUnique({
          where: { email: user.email },
          select: { id: true },
        });

        token.userId = accountUser?.id;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === "string") {
        session.user.id = token.userId;
      }

      return session;
    },
  },
};