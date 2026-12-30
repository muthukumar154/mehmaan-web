import type { Me } from "./types";

/** Which product a business runs. Mirrors mehmaan-api `src/hotels/industry.ts`. */
export type Industry = "hotel" | "retail" | "realty";

/** A business without the field (an older API) is a hotel. */
export function industryOf(business: { industry?: Industry }): Industry {
  return business.industry ?? "hotel";
}

/** The signed-in user with only the businesses this web app is for. */
export function meFor(industry: Industry, me: Me): Me {
  return { ...me, hotels: me.hotels.filter((hotel) => industryOf(hotel) === industry) };
}
