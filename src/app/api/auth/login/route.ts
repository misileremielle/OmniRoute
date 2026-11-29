import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCachedSettings } from "@/lib/db/settings";
import { cookies } from "next/headers";
import {
  ensurePersistentManagementPasswordHash,
  getStoredManagementPassword,
  isKnownInsecureManagementPassword,
  verifyManagementPassword,
} from "@/lib/auth/managementPassword";
import { isFeatureFlagEnabled } from "@/shared/utils/featureFlags";
import { isNextBuildPhase } from "@/lib/buildPhase";
import { loginSchema } from "@/shared/validation/schemas";
import { isValidationFailure, validateBody } from "@/shared/validation/helpers";
import {
  beginLoginAttempt,
  clearLoginAttempts,
  endLoginAttempt,
  recordLoginFailure,
} from "@/server/auth/loginGuard";
import {
  MFA_PENDING_COOKIE,
  getDashboardJwtSecret,
  mintDashboardSessionToken,
  mintMfaPendingToken,
} from "@/shared/utils/dashboardSessionToken";
import { isMfaRequiredForRequest } from "@/server/auth/dashboardMfa";
import { mfaPendingCookieOptions } from "@/server/auth/mfaRouteSupport";
import { getClientIpFromRequest } from "@/lib/ipUtils";
import { getLoginLockoutKey, isHostOperatorRequest } from "@/server/auth/loginPeer";

/**
 * Whether the module-level missing-JWT_SECRET warning should fire. It is
 * suppressed while `next build` imports this route to collect page data, where
 * the secret is legitimately absent (the operator supplies it at container
 * start) and the FATAL wording is misleading rather than actionable (#16320).
 * The POST handler still fails closed when the secret is missing at runtime.
 */
function shouldWarnMissingJwtSecret(): boolean {
  return !process.env.JWT_SECRET && !isNextBuildPhase();
}

// SECURITY: No hardcoded fallback — JWT_SECRET must be configured.
if (shouldWarnMissingJwtSecret()) {
  console.error("[SECURITY] FATAL: JWT_SECRET is not set. Login authentication is disabled.");
}

// Test seam for cookie store injection without affecting runtime behavior.
export const authRouteInternals = {
  getCookieStore: cookies,
  /** True when the module-level missing-JWT_SECRET warning should fire (#16320). */
  shouldWarnMissingJwtSecret,
};

export async function POST(request: NextRequest) {
  const forwardedIp = getClientIpFromRequest(request);
  // Slot reserved by the guard while the password is verified; released on every exit.
  let heldSlotKey: string | null | undefined;
  let holdsSlot = false;

  try {
    // Fail-fast if JWT_SECRET is not configured
    if (!process.env.JWT_SECRET) {
      return NextResponse.json(
        { error: "Server misconfigured: JWT_SECRET not set. Contact administrator." },
        { status: 500 }
      );
    }

    let rawBody;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: {
            message: "Invalid request",
            details: [{ field: "body", message: "Invalid JSON body" }],
          },
        },
        { status: 400 }
      );
    }

    // Zod validation
    const validation = validateBody(loginSchema, rawBody);
    if (isValidationFailure(validation)) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const password = typeof validation.data.password === "string" ? validation.data.password : "";
    if (!password) {
      return NextResponse.json({ error: "Invalid password payload" }, { status: 400 });
    }
    const settings = await getCachedSettings();
    const lockoutKey = getLoginLockoutKey(request, forwardedIp);
    const oidcDisabledPassword =
      settings.oidcEnabled === true &&
      (settings.oidcDisablePasswordLogin === true ||
        isFeatureFlagEnabled("OMNIROUTE_OIDC_DISABLE_PASSWORD_LOGIN") ||
        process.env.OMNIROUTE_OIDC_DISABLE_PASSWORD_LOGIN === "true" ||
        process.env.OIDC_DISABLE_PASSWORD_LOGIN === "true");

    if (oidcDisabledPassword) {
      return NextResponse.json(
        { error: "Password login is disabled when OIDC is active. Please sign in with OIDC." },
        { status: 403 }
      );
    }

    const bruteForceEnabled = settings.bruteForceProtection !== false;

    const guardCheck = beginLoginAttempt(lockoutKey, { enabled: bruteForceEnabled });
    if (!guardCheck.allowed) {
      return NextResponse.json(
        { error: "Too many failed attempts. Try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(guardCheck.retryAfterSeconds || 60) },
        }
      );
    }

    holdsSlot = true;
    heldSlotKey = lockoutKey;

    const passwordState = await ensurePersistentManagementPasswordHash({
      settings,
      source: "auth.login",
    });
    const storedHash = getStoredManagementPassword(passwordState.settings);

    if (!storedHash) {
      return NextResponse.json(
        { error: "No password configured. Complete onboarding first.", needsSetup: true },
        { status: 403 }
      );
    }

    const isValid = await verifyManagementPassword(password, storedHash);

    // #13679 (PR D, item #5): the well-known INITIAL_PASSWORD placeholder shipped
    // in .env.example / contrib/podman/omniroute.container / docker deploy
    // manifests is a public, guessable credential. Anyone who knows it (i.e.
    // everyone) can otherwise sign in from anywhere the dashboard is reachable.
    // `ensurePersistentManagementPasswordHash()` already warns loudly on boot,
    // but that is a log line, not a control — refuse the login here instead
    // whenever it matches AND the request is not loopback, forcing the operator
    // to rotate the password from a trusted local console first. Locality comes
    // from the socket peer the authz pipeline stamped, not from forwarding
    // headers: a remote caller can send `X-Forwarded-For: 127.0.0.1` at will.
    if (isValid && isKnownInsecureManagementPassword(password) && !isHostOperatorRequest(request)) {
      return NextResponse.json(
        {
          error:
            "The management password is still set to the well-known default. " +
            "Log in from localhost and change it before signing in remotely.",
        },
        { status: 403 }
      );
    }

    if (isValid) {
      const forceSecureCookie = process.env.AUTH_COOKIE_SECURE === "true";
      const forwardedProtoHeader = request.headers.get("x-forwarded-proto") || "";
      const forwardedProto = forwardedProtoHeader.split(",")[0].trim().toLowerCase();
      const isHttpsRequest = forwardedProto === "https" || request.nextUrl?.protocol === "https:";
      const useSecureCookie = forceSecureCookie || isHttpsRequest;

      // Opt-in TOTP: the password is only the first factor. Hand back a short-lived pending
      // token (no session claim) that /api/auth/mfa/verify trades for the session. The
      // failure counter is deliberately NOT cleared here — the login is not complete, and
      // resetting it would hand a fresh lockout budget to whoever brute-forces the code.
      if (isMfaRequiredForRequest(request)) {
        const pendingToken = await mintMfaPendingToken(getDashboardJwtSecret()!);
        const pendingCookieStore = await authRouteInternals.getCookieStore();
        pendingCookieStore.set(
          MFA_PENDING_COOKIE,
          pendingToken,
          mfaPendingCookieOptions(useSecureCookie)
        );
        return NextResponse.json({ success: false, mfaRequired: true });
      }

      const token = await mintDashboardSessionToken(getDashboardJwtSecret()!);

      const cookieStore = await authRouteInternals.getCookieStore();
      cookieStore.set("auth_token", token, {
        httpOnly: true,
        secure: useSecureCookie,
        sameSite: "lax",
        path: "/",
        // 30 days — bound the cookie lifetime to the JWT's 30d expiry so the browser
        // drops it on the same schedule the token stops being valid (Seg3 hardening).
        maxAge: 60 * 60 * 24 * 30,
      });

      clearLoginAttempts(lockoutKey);
      return NextResponse.json({ success: true });
    }

    const failureDecision = recordLoginFailure(lockoutKey, { enabled: bruteForceEnabled });

    if (!failureDecision.allowed) {
      return NextResponse.json(
        { error: "Too many failed attempts. Try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(failureDecision.retryAfterSeconds || 60) },
        }
      );
    }

    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  } catch (error) {
    console.error("[AUTH] Login failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    if (holdsSlot) endLoginAttempt(heldSlotKey);
  }
}
