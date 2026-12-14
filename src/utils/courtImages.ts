export const BADMINTON_HERO_IMAGES = [
  "/images/courts/cau-long/badminton-05.webp",
  "/images/courts/cau-long/badminton-01.webp",
] as const;

export const BADMINTON_CARD_IMAGES = [
  "/images/courts/cau-long/badminton-05.webp",
  "/images/courts/cau-long/badminton-01.webp",
  "/images/courts/cau-long/badminton-02.webp",
  "/images/courts/cau-long/badminton-03.webp",
  "/images/courts/cau-long/badminton-04.webp",
] as const;

export const FOOTBALL_HERO_IMAGES = [
  "/images/courts/bong-da/football-06.webp",
  "/images/courts/bong-da/football-05.webp",
  "/images/courts/bong-da/football-04.webp",
] as const;

export const FOOTBALL_CARD_IMAGES = [
  "/images/courts/bong-da/football-06.webp",
  "/images/courts/bong-da/football-05.webp",
  "/images/courts/bong-da/football-04.webp",
  "/images/courts/bong-da/football-01.webp",
  "/images/courts/bong-da/football-02.webp",
  "/images/courts/bong-da/football-03.webp",
  "/images/courts/bong-da/football-07.webp",
  "/images/courts/bong-da/football-08.webp",
] as const;

export const PICKLEBALL_IMAGE = "/images/hero-pickleball.jpg";
export const BASKETBALL_IMAGE = "/images/courts/basketball-01.jpg";
export const TENNIS_IMAGE = "/images/courts/tennis-01.jpg";
export const GOLF_IMAGE = "/images/courts/golf-01.jpg";

export type ResolvedCourtImage = {
  src: string | null;
  isIllustration: boolean;
  alt: string;
};

function normalizeSport(sport?: string | null): string {
  return (sport || "").trim().toLowerCase();
}

export function resolveClubImage(params: {
  id?: number | string | null;
  name?: string | null;
  sport?: string | null;
  imageAvatar?: string | null;
  preferLandscape?: boolean;
}): ResolvedCourtImage {
  const name = (params.name || "Sân thể thao").trim();
  const approved = (params.imageAvatar || "").trim();
  if (approved) {
    return {
      src: approved,
      isIllustration: false,
      alt: name,
    };
  }

  const s = normalizeSport(params.sport);
  const seed = Math.abs(Number(params.id || 0)) || name.length;

  if (s.includes("cầu lông") || s.includes("cau long") || s.includes("badminton")) {
    const pool = params.preferLandscape ? BADMINTON_HERO_IMAGES : BADMINTON_CARD_IMAGES;
    return {
      src: pool[seed % pool.length],
      isIllustration: false,
      alt: name,
    };
  }

  if (
    s.includes("bóng đá") ||
    s.includes("bong da") ||
    s.includes("football") ||
    s.includes("soccer") ||
    s.includes("futsal")
  ) {
    const pool = params.preferLandscape ? FOOTBALL_HERO_IMAGES : FOOTBALL_CARD_IMAGES;
    return {
      src: pool[seed % pool.length],
      isIllustration: false,
      alt: name,
    };
  }

  if (s.includes("pickle")) {
    return {
      src: PICKLEBALL_IMAGE,
      isIllustration: false,
      alt: name,
    };
  }

  if (s.includes("bóng rổ") || s.includes("bong ro") || s.includes("basketball")) {
    return {
      src: BASKETBALL_IMAGE,
      isIllustration: false,
      alt: name,
    };
  }

  if (s.includes("tennis")) {
    return {
      src: TENNIS_IMAGE,
      isIllustration: false,
      alt: name,
    };
  }

  if (s.includes("golf")) {
    return {
      src: GOLF_IMAGE,
      isIllustration: false,
      alt: name,
    };
  }

  return {
    src: BADMINTON_CARD_IMAGES[seed % BADMINTON_CARD_IMAGES.length],
    isIllustration: false,
    alt: name,
  };
}
