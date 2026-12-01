import { apiPost } from "@/lib/api-browser";

import type { User } from "../types";

export type LoginInput = { email: string; password: string };
export type RegisterInput = { email: string; password: string; full_name?: string };

export async function login(input: LoginInput): Promise<User> {
  return (await apiPost<User>("/auth/login/", input)) as User;
}

export async function register(input: RegisterInput): Promise<User> {
  return (await apiPost<User>("/auth/register/", input)) as User;
}

export async function logout(): Promise<void> {
  await apiPost<void>("/auth/logout/");
}
