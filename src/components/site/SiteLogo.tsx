import Image from "next/image";

export function SiteLogo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/images/thumbnail.png"
      alt="Najm Estate"
      width={173}
      height={200}
      unoptimized
      className={`w-auto object-contain ${className}`}
    />
  );
}
