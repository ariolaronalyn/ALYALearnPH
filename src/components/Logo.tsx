import Image from "next/image";
import Link from "next/link";

const EMBLEM_ASPECT = 1000 / 1300; // ALYA_app_icon_emblem.svg viewBox

type LogoProps = {
  /** "full" = emblem + wordmark (lockup, needs ~220px width). "emblem" = mark alone. */
  variant?: "full" | "emblem";
  /** Emblem height in px. Manual §1.1 minimum is 48px. */
  size?: number;
  href?: string | null;
  className?: string;
};

export function Logo({ variant = "full", size = 48, href = "/", className = "" }: LogoProps) {
  const mark = (
    <Image
      src="/ALYA_app_icon_emblem.svg"
      alt="ALYALearn PH"
      width={size / EMBLEM_ASPECT}
      height={size}
      priority
    />
  );

  const content = (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {mark}
      {variant === "full" && (
        <span className="font-semibold tracking-tight" style={{ color: "var(--ink)", fontSize: size * 0.42 }}>
          ALYALearn <span className="font-normal">PH</span>
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} aria-label="ALYALearn PH home">
      {content}
    </Link>
  );
}
