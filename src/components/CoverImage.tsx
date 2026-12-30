import type { ReactNode, ImgHTMLAttributes } from "react";

type CoverImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  children?: ReactNode;
  fallback?: ReactNode;
  loading?: ImgHTMLAttributes<HTMLImageElement>["loading"];
  referrerPolicy?: ImgHTMLAttributes<HTMLImageElement>["referrerPolicy"];
  onError?: ImgHTMLAttributes<HTMLImageElement>["onError"];
};

export function CoverImage({
  src,
  alt,
  className = "",
  children,
  fallback,
  loading = "lazy",
  referrerPolicy,
  onError,
}: CoverImageProps) {
  return (
    <div
      className={`relative overflow-hidden bg-surface-container ${className}`}
      style={
        src
          ? {
              backgroundImage: `url(${JSON.stringify(src)})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
    >
      {src ? (
        <>
          <div className="absolute inset-0 bg-white/30 backdrop-blur-md" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            className="absolute inset-0 z-[1] h-full w-full object-contain"
            loading={loading}
            decoding="async"
            referrerPolicy={referrerPolicy}
            onError={onError}
          />
        </>
      ) : (
        (fallback ?? null)
      )}
      {children}
    </div>
  );
}
