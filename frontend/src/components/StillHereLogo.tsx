import Image from "next/image";

type StillHereLogoProps = {
  className?: string;
  priority?: boolean;
};

export function StillHereLogo({
  className = "stillhere-logo",
  priority = false,
}: StillHereLogoProps) {
  return (
    <Image
      alt=""
      aria-hidden="true"
      className={className}
      height={160}
      priority={priority}
      src="/assets/stillhere-logo-ai.png"
      width={160}
    />
  );
}
