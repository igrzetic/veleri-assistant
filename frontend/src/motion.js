import { gsap } from "gsap";

const motionAllowed = "(prefers-reduced-motion: no-preference)";

// Stable React callback refs run on mount and clean up when the element leaves.
export function reveal(element) {
  if (!window.matchMedia(motionAllowed).matches) return;
  const tween = gsap.from(element, {
    opacity: 0,
    y: 5,
    duration: 0.2,
    ease: "power2.out",
    clearProps: "opacity,transform",
  });
  return () => tween.revert();
}

export function bounceDots(element) {
  const media = gsap.matchMedia();
  media.add(motionAllowed, () => {
    gsap.timeline({ repeat: -1, repeatDelay: 0.24 })
      .to(element.children, {
        y: -5,
        opacity: 1,
        duration: 0.24,
        ease: "sine.inOut",
        stagger: { each: 0.13, repeat: 1, yoyo: true },
      });
  });
  return () => media.revert();
}

export function revealPanel(element) {
  const media = gsap.matchMedia();
  media.add(motionAllowed, () => {
    const offset = parseFloat(getComputedStyle(element).getPropertyValue("--offset")) || 4;
    gsap.fromTo(element, { opacity: 0, y: offset, scale: 0.99 }, {
      opacity: 1, y: 0, scale: 1, duration: 0.16, ease: "power1.out",
      clearProps: "opacity,transform",
    });
  });
  return () => media.revert();
}
