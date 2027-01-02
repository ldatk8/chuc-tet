import { unstable_rethrow } from 'next/navigation';
import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import { getOwnerSessionFromCookie, type OwnerCookieSession } from '@/lib/security';

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() &&
      process.env.AUTH_GOOGLE_SECRET?.trim()
  );
}

const providers: NextAuthConfig['providers'] = isGoogleAuthConfigured()
  ? [
      Google({
        clientId: process.env.AUTH_GOOGLE_ID!.trim(),
        clientSecret: process.env.AUTH_GOOGLE_SECRET!.trim(),
      }),
    ]
  : [];

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: {
    strategy: 'jwt',
  },
  secret: process.env.AUTH_SECRET,
  callbacks: {
    async jwt({ token, profile }) {
      const profileSub =
        profile && typeof profile.sub === 'string' ? profile.sub : undefined;
      if (profileSub) {
        token.googleSub = profileSub;
      } else if (typeof token.googleSub !== 'string' && token.sub) {
        token.googleSub = token.sub;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const sub =
          typeof token.googleSub === 'string' ? token.googleSub : token.sub;
        session.user.id = String(sub ?? '');
      }
      return session;
    },
  },
});

export async function checkIsHouseOwnerWithCookie(
  house: {
    slug: string;
    ownerGoogleSub?: string | null;
    ownerCodeVersion?: number | null;
  },
  ownerCookie: OwnerCookieSession
): Promise<boolean> {
  if (ownerCookie.slugs.includes(house.slug)) {
    const requiredVersion =
      typeof house.ownerCodeVersion === 'number' &&
      Number.isInteger(house.ownerCodeVersion) &&
      house.ownerCodeVersion >= 1
        ? house.ownerCodeVersion
        : 1;
    const cookieVersion = ownerCookie.versions[house.slug] ?? 1;
    if (cookieVersion >= requiredVersion) {
      return true;
    }
  }

  if (!house.ownerGoogleSub) {
    return false;
  }

  try {
    const session = await auth();
    return Boolean(session?.user?.id && session.user.id === house.ownerGoogleSub);
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}

export async function checkIsHouseOwner(house: {
  slug: string;
  ownerGoogleSub?: string | null;
  ownerCodeVersion?: number | null;
}): Promise<boolean> {
  const ownerCookie = await getOwnerSessionFromCookie();
  return checkIsHouseOwnerWithCookie(house, ownerCookie);
}
