import { apiPatch, apiPost } from "@/lib/api-browser";

import type { User } from "../types";

export type LoginInput = { email: string; password: string };
export type RegisterInput = { email: string; password: string; full_name?: string; website?: string };

export async function login(input: LoginInput): Promise<User> {
  return apiPost<User>("/auth/login/", input);
}

export async function register(input: RegisterInput): Promise<User> {
  return apiPost<User>("/auth/register/", input);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiPost<void>("/auth/password-reset/", { email });
}

export async function resetPassword(input: { uid: string; token: string; password: string }): Promise<void> {
  await apiPost<void>("/auth/password-reset/confirm/", input);
}

export async function logout(): Promise<void> {
  await apiPost<void>("/auth/logout/");
}

export type ProfileInput = { full_name: string; phone_number: string | null };

export async function updateProfile(input: ProfileInput): Promise<User> {
  return apiPatch<User>("/auth/me/", input);
}
