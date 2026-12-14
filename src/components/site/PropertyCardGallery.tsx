"use client";

import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Home } from "lucide-react";
import { showRouteLoading } from "@/components/site/PageTransition";
import { withReturnTo } from "@/lib/navigation-return";

type Props = {
  images: string[];
  title: string;
  href: string;
  className?: string;
  showArrows?: boolean;
  children?: ReactNode;
};

/** Swipeable / draggable image gallery used by both desktop and mobile property cards. */
export function PropertyCardGallery({
  images,
  title,
  href,
  className = "",
  showArrows = true,
  children,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const trackRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ active: false, startX: 0, startLeft: 0, moved: false });
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragging, setDragging] = useState(false);

  const slides = images.filter(Boolean);
  const count = slides.length;
  const query = searchParams.toString();
  const returnTo = `${pathname}${query ? `?${query}` : ""}`;
  const destination = href.startsWith("/properties/") ? withReturnTo(href, returnTo) : href;

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track || count <= 1) return;
    const next = ((index % count) + count) % count;
    track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
    setActiveIndex(next);
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    const next = Math.round(track.scrollLeft / track.clientWidth);
    if (next !== activeIndex && next >= 0 && next < count) setActiveIndex(next);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || count <= 1) return;
    const track = trackRef.current;
    if (!track) return;
    dragState.current = {
      active: true,
      startX: event.clientX,
      startLeft: track.scrollLeft,
      moved: false,
    };
    setDragging(true);
    track.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    const track = trackRef.current;
    if (!track) return;
    const delta = event.clientX - dragState.current.startX;
    if (Math.abs(delta) > 5) dragState.current.moved = true;
    track.scrollLeft = dragState.current.startLeft - delta;
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    const track = trackRef.current;
    dragState.current.active = false;
    setDragging(false);
    if (!track) return;
    if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    const delta = event.clientX - dragState.current.startX;
    const width = track.clientWidth || 1;
    let target = Math.round(track.scrollLeft / width);
    if (Math.abs(delta) > 28 && Math.abs(delta) < width * 0.5) {
      target = delta < 0 ? Math.min(count - 1, activeIndex + 1) : Math.max(0, activeIndex - 1);
    }
    track.scrollTo({ left: target * width, behavior: "smooth" });
    setActiveIndex(target);
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) {
      event.preventDefault();
      dragState.current.moved = false;
      return;
    }
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      pathname === href
    ) {
      return;
    }
    showRouteLoading();
    window.requestAnimationFrame(() => router.push(destination));
  };

  const visibleDots = Math.min(count, 5);
  const dotStart = count <= 5 ? 0 : Math.min(Math.max(activeIndex - 2, 0), count - 5);

  return (
    <div className={`group/gallery relative overflow-hidden bg-cream ${className}`}>
      {count > 0 ? (
        <div
          ref={trackRef}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={handleClick}
          role="link"
          tabIndex={0}
          aria-label={`View ${title}`}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              showRouteLoading();
              window.requestAnimationFrame(() => router.push(destination));
            } else if (event.key === "ArrowRight" && count > 1) {
              event.preventDefault();
              goTo(activeIndex + 1);
            } else if (event.key === "ArrowLeft" && count > 1) {
              event.preventDefault();
              goTo(activeIndex - 1);
            }
          }}
          className={`flex h-full w-full cursor-pointer overflow-x-auto scrollbar-hidden select-none ${
            dragging ? "snap-none scroll-auto" : "snap-x snap-mandatory scroll-smooth"
          }`}
        >
          {slides.map((src, index) => (
            <div key={`${src}-${index}`} className="h-full w-full shrink-0 snap-center">
              <img
                src={src}
                alt={index === 0 ? title : `${title} — photo ${index + 1}`}
                loading="lazy"
                draggable={false}
                className="h-full w-full object-cover transition-transform duration-500 group-hover/gallery:scale-[1.02]"
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          onClick={handleClick}
          role="link"
          tabIndex={0}
          aria-label={`View ${title}`}
          className="flex h-full w-full cursor-pointer items-center justify-center bg-cream text-muted-foreground"
        >
          <Home className="h-7 w-7 opacity-40" strokeWidth={1.75} />
        </div>
      )}

      {children}

      {count > 1 && showArrows && (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={(event) => {
              event.stopPropagation();
              goTo(activeIndex - 1);
            }}
            className="absolute left-2 top-1/2 z-20 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground opacity-0 shadow-sm backdrop-blur-sm transition-all hover:bg-white group-hover/gallery:opacity-100 sm:flex"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={(event) => {
              event.stopPropagation();
              goTo(activeIndex + 1);
            }}
            className="absolute right-2 top-1/2 z-20 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground opacity-0 shadow-sm backdrop-blur-sm transition-all hover:bg-white group-hover/gallery:opacity-100 sm:flex"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </>
      )}

      {count > 1 && (
        <div
          className="pointer-events-auto absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/30 px-2 py-1 backdrop-blur-sm"
          onClick={(event) => event.stopPropagation()}
        >
          {Array.from({ length: visibleDots }, (_, offset) => {
            const idx = dotStart + offset;
            const isActive = idx === activeIndex;
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Show image ${idx + 1} of ${count}`}
                onClick={(event) => {
                  event.stopPropagation();
                  goTo(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  isActive ? "w-3.5 bg-white" : "w-1.5 bg-white/60 hover:bg-white/90"
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
