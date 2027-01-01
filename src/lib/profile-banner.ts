import { useCallback, useEffect, useState } from "react";

export const PROFILE_BANNERS_STORAGE_KEY = "dimisi-profile-banners";
export const PROFILE_BANNER_UPDATED_EVENT = "dimisi-profile-banner-updated";
export const MAX_PROFILE_BANNER_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_PROFILE_BANNER_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

function readMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PROFILE_BANNERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_BANNERS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(PROFILE_BANNER_UPDATED_EVENT));
  } catch (err) {
    if (err instanceof DOMException && err.name === "QuotaExceededError") {
      throw new Error("Browser storage quota exceeded. Please choose a smaller banner image.");
    }
    throw new Error("Could not save banner image to browser storage.");
  }
}

export function validateProfileBannerFile(file: File): string | null {
  if (!ALLOWED_PROFILE_BANNER_TYPES.includes(file.type)) {
    return "Please upload a PNG, JPG, WebP, or GIF image.";
  }
  if (file.size > MAX_PROFILE_BANNER_BYTES) {
    return "Banner image exceeds the 2 MB browser storage limit.";
  }
  return null;
}

export function readBannerAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read banner image."));
    };
    reader.onerror = () => reject(new Error("Could not read banner image."));
    reader.readAsDataURL(file);
  });
}

export function getProfileBanner(userKey: string): string | null {
  if (!userKey) return null;
  const map = readMap();
  return map[userKey] || null;
}

export function setProfileBanner(userKey: string, dataUrl: string): void {
  if (!userKey) return;
  const map = readMap();
  map[userKey] = dataUrl;
  writeMap(map);
}

export function removeProfileBanner(userKey: string): void {
  if (!userKey) return;
  const map = readMap();
  delete map[userKey];
  writeMap(map);
}

export function useProfileBanner(userKey: string) {
  const [banner, setBannerState] = useState<string | null>(() => getProfileBanner(userKey));

  useEffect(() => {
    setBannerState(getProfileBanner(userKey));
  }, [userKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => setBannerState(getProfileBanner(userKey));
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROFILE_BANNERS_STORAGE_KEY || e.key === null) sync();
    };
    window.addEventListener(PROFILE_BANNER_UPDATED_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PROFILE_BANNER_UPDATED_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, [userKey]);

  const uploadBanner = useCallback(
    async (file: File) => {
      const err = validateProfileBannerFile(file);
      if (err) throw new Error(err);
      const dataUrl = await readBannerAsDataUrl(file);
      setProfileBanner(userKey, dataUrl);
      setBannerState(dataUrl);
      return dataUrl;
    },
    [userKey],
  );

  const clearBanner = useCallback(() => {
    removeProfileBanner(userKey);
    setBannerState(null);
  }, [userKey]);

  return { banner, uploadBanner, clearBanner };
}
