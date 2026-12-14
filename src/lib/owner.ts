// Site owner identity derived from NEXT_PUBLIC_FULL_NAME.
// Never hard-code personal names as fallbacks.

const ENV_KEY = "NEXT_PUBLIC_FULL_NAME";

function readRawOwnerName(): string {
  const runtimeValue =
    typeof process !== "undefined" && process.env
      ? process.env[ENV_KEY]
      : undefined;
  return (runtimeValue || process.env.NEXT_PUBLIC_FULL_NAME || "").trim();
}

export const rawOwnerName: string = readRawOwnerName();
export const ownerFullName: string = rawOwnerName || "Photographer";
export const ownerFirstName: string =
  rawOwnerName.split(/\s+/).filter(Boolean)[0] || "Photographer";
export const brandName: string = rawOwnerName
  ? `${rawOwnerName} Photography`
  : "Photography";
