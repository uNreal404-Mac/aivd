"use client";

import { useEffect } from "react";

import { SIGNUP_COOKIE, observeGenerationResponse, parseSignupCookie, sendGa4Event } from "@/lib/ga4";

type Patched = typeof window.fetch & { __aivdGa4?: true };

/**
 * Forwards funnel events to GA4 from one place, so every studio, the canvas
 * and the homepage generator are covered without each calling gtag:
 * - generation_started / generation_succeeded from the generate and status API responses;
 * - sign_up from the one-shot cookie the auth hook sets when sign-up credits are granted.
 * purchase_completed is sent by the checkout success page, auth_failed by trackClientEvent.
 */
export function Ga4Bridge() {
  useEffect(() => {
    const current = window.fetch as Patched;
    if (!current.__aivdGa4) {
      const original = window.fetch.bind(window);
      const patched: Patched = async (input, init) => {
        const response = await original(input, init);
        void observeGenerationResponse(input, init, response).catch(() => undefined);
        return response;
      };
      patched.__aivdGa4 = true;
      window.fetch = patched;
    }

    // The gtag script loads after hydration; give it a few seconds.
    let tries = 0;
    const timer = window.setInterval(() => {
      const signup = parseSignupCookie(document.cookie);
      if (!signup) {
        window.clearInterval(timer);
        return;
      }
      tries += 1;
      // The cookie is cleared right after, so a reload cannot send it twice.
      const sent = sendGa4Event("sign_up", { method: signup.method, credits: signup.credits });
      if (sent || tries >= 20) {
        document.cookie = `${SIGNUP_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
        window.clearInterval(timer);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
