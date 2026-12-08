import type { LoginInput, OnboardingInput, RegisterInput } from '@coachos/shared';
import { apiRequest } from './apiClient';
import {
  AuthResponseSchema,
  CoachLinkResponseSchema,
  MeResponseSchema,
  OnboardingResponseSchema,
} from './apiSchemas';
import type {
  AuthResponse,
  CoachLinkRequestView,
  MeResponse,
  OnboardingResponse,
} from './apiTypes';

/** Typed auth, profile and coach-link calls used by the onboarding flow. */

export function login(input: LoginInput): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: input,
    auth: false,
    schema: AuthResponseSchema,
  });
}

export function register(input: RegisterInput): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: input,
    auth: false,
    schema: AuthResponseSchema,
  });
}

export function fetchMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/auth/me', {
    schema: MeResponseSchema,
  });
}

export function submitOnboarding(
  input: OnboardingInput,
): Promise<OnboardingResponse> {
  return apiRequest<OnboardingResponse>('/api/profile/onboarding', {
    method: 'POST',
    body: input,
    schema: OnboardingResponseSchema,
  });
}

export function sendCoachLinkRequest(
  coachCode: string,
): Promise<CoachLinkRequestView> {
  return apiRequest<CoachLinkRequestView>('/api/coach/link-request', {
    method: 'POST',
    body: { coachCode },
    schema: CoachLinkResponseSchema,
  });
}
