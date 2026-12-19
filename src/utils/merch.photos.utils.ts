import sheet1 from "../assets/images/merch/merch-1.png";
import sheet2 from "../assets/images/merch/merch-2.png";
import sheet3 from "../assets/images/merch/merch-3.png";
import sheet4 from "../assets/images/merch/merch-4.png";
import sheet5 from "../assets/images/merch/merch-5.png";
import sheet6 from "../assets/images/merch/merch-6.png";

/** A product's crop of one of the committee's merchandise sheets: x/y/w/h in the sheet's own pixels. */
export interface IMerchPhoto {
  image: string;
  /** The whole sheet's size. */
  width: number;
  height: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const SHEETS = [
  { image: sheet1, width: 472, height: 835 },
  { image: sheet2, width: 472, height: 382 },
  { image: sheet3, width: 472, height: 379 },
  { image: sheet4, width: 471, height: 474 },
  { image: sheet5, width: 470, height: 467 },
  { image: sheet6, width: 473, height: 566 },
];

const crop = (sheet: number, x: number, y: number, w: number, h: number): IMerchPhoto => ({ ...SHEETS[sheet], x, y, w, h });

/**
 * The approved design's photos: the committee supplied a few sheets with several products each, so
 * every product shows its own crop (same numbers as the reference page's catalog).
 */
export const MERCH_PHOTOS: Record<string, IMerchPhoto> = {
  "SPCT-01": crop(0, 3, 211, 464, 292),
  "SPCT-02": crop(2, 190, 6, 277, 188),
  "SPCT-03": crop(3, 205, 5, 263, 235),
  "SPCT-04": crop(1, 7, 212, 91, 88),
  "SPCT-05": crop(1, 104, 194, 74, 106),
  "SPCT-06": crop(4, 202, 279, 65, 75),
  "SPCT-07": crop(1, 288, 213, 83, 86),
  "SPCT-08": crop(3, 161, 287, 151, 99),
  "SPCT-09": crop(5, 188, 44, 111, 164),
  "SPCT-10": crop(5, 309, 45, 161, 161),
  "SPCT-11": crop(5, 30, 281, 196, 151),
  "SPCT-12": crop(5, 262, 281, 196, 152),
};
