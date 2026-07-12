import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users } from "./db/schema";

async function upsertGoogleUser(email: string, googleId: string, name: string) {
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    // Blueprint Screen 3 calls for a one-time confirmation screen before linking an existing
    // email account to Google — deferred to when the full login UI is built (see plan §4).
    if (!existing.googleId) {
      await db.update(users).set({ googleId, authProvider: "google" }).where(eq(users.id, existing.id));
    }
    return;
  }
  await db.insert(users).values({ name, email, googleId, authProvider: "google", role: "parent" });
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const [user] = await db.select().from(users).where(eq(users.email, credentials.email));
        if (!user) return null;
        if (!user.passwordHash) {
          // Google-only account — reject with a clear message, not a generic failure (manual §5.1)
          throw new Error("This account uses Google sign-in. Please use Continue with Google.");
        }
        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;
        return { id: String(user.id), name: user.name, email: user.email, role: user.role };
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "google" && profile?.email) {
        await upsertGoogleUser(profile.email, account.providerAccountId, profile.name ?? "");
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: string }).role;
        token.id = (user as { id?: string }).id;
      }
      if ((!token.role || !token.id) && token.email) {
        const [dbUser] = await db.select().from(users).where(eq(users.email, token.email));
        if (dbUser) {
          token.role = dbUser.role;
          token.id = String(dbUser.id);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as typeof session.user & { role?: string; id?: string }).role = token.role as
          | string
          | undefined;
        (session.user as typeof session.user & { role?: string; id?: string }).id = token.id as string | undefined;
      }
      return session;
    },
  },
};
