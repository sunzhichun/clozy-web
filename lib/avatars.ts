/** 预设 2D 形象路径（可替换为 Figma 导出资源） */

export const PRESET_AVATAR = {
  male: "/avatars/preset-male.svg",
  female: "/avatars/preset-female.svg",
} as const;

export type PresetGender = keyof typeof PRESET_AVATAR;

export function avatarUrlForGender(gender: PresetGender): string {
  return PRESET_AVATAR[gender];
}

/** 由 `profiles.avatar_url` 反推展示用性别（试衣页等） */
export function genderFromAvatarUrl(url: string | null): PresetGender | null {
  if (!url) return null;
  if (url.includes("preset-male") || url.endsWith(PRESET_AVATAR.male)) {
    return "male";
  }
  if (url.includes("preset-female") || url.endsWith(PRESET_AVATAR.female)) {
    return "female";
  }
  return null;
}
