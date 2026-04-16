/** A.1 mock — A.2 将改为以 Supabase `profiles` 为准 */

export const ONBOARDING_DONE_KEY = "clozy_onboarding_done";
export const MOCK_GENDER_KEY = "clozy_mock_gender";

const MOCK_GENDER_EVENT = "clozy-mock-gender-changed";

export type MockGender = "female" | "male";

export function isOnboardingDone(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ONBOARDING_DONE_KEY) === "1";
}

export function setOnboardingDone(): void {
  window.localStorage.setItem(ONBOARDING_DONE_KEY, "1");
}

export function setMockGender(gender: MockGender): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MOCK_GENDER_KEY, gender);
  window.dispatchEvent(new Event(MOCK_GENDER_EVENT));
}

/** 供 `useSyncExternalStore`：同页切换性别时触发重渲染 */
export function subscribeMockGender(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const run = () => onChange();
  window.addEventListener(MOCK_GENDER_EVENT, run);
  window.addEventListener("storage", run);
  return () => {
    window.removeEventListener(MOCK_GENDER_EVENT, run);
    window.removeEventListener("storage", run);
  };
}

export function getMockGenderSnapshot(): MockGender {
  if (typeof window === "undefined") return "female";
  return getMockGender() ?? "female";
}

export function getMockGender(): MockGender | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(MOCK_GENDER_KEY);
  return v === "female" || v === "male" ? v : null;
}

export function clearOnboardingMock(): void {
  window.localStorage.removeItem(ONBOARDING_DONE_KEY);
  window.localStorage.removeItem(MOCK_GENDER_KEY);
}
