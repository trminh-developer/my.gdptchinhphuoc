import React, { useEffect, useState } from "react";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  sizeClassName?: string;
  textClassName?: string;
  className?: string;
}

function getInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Displays a circular member avatar with graceful initials fallback when no image is set or loading fails.
 */
export function Avatar({
  src,
  name,
  sizeClassName = "w-14 h-14",
  textClassName = "text-base",
  className = "",
}: AvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || "Avatar"}
        onError={() => setFailed(true)}
        className={`${sizeClassName} rounded-full object-cover border border-[#E2E8F0] bg-white shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || "Avatar"}
      className={`${sizeClassName} ${textClassName} rounded-full bg-[#2F6B4F] text-white font-semibold flex items-center justify-center border border-[#E2E8F0] shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
