/** Finds the product of a photo by its file name: "KUR-101-2.jpg". */

export interface CodedProduct {
  id: string;
  code: string;
  name: string;
  photos: number;
  /** Its colours, so a photo can be marked with one. Older APIs leave it out. */
  colours?: string[];
}

export const codeKey = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** "KUR-101" also finds "kur101" and "KUR 101", but not "KUR-1012" or "KUR-10-1". */
function pattern(code: string): RegExp {
  const parts = code.toUpperCase().match(/[A-Z]+|\d+/g) ?? [];
  const last = parts.at(-1) ?? "";
  return new RegExp(`(?<![A-Z0-9])${parts.join("[^A-Z0-9]{0,3}")}(?!${/\d/.test(last) ? "\\d" : "[A-Z]"})`, "i");
}

export interface PhotoMatch {
  productId: string | null;
  /** "-2" after the code: the photo's place. */
  order: number;
}

export function photoMatcher(products: CodedProduct[]): (fileName: string) => PhotoMatch {
  const patterns = products
    .map((product) => ({ id: product.id, length: codeKey(product.code).length, pattern: pattern(product.code) }))
    .sort((a, b) => b.length - a.length);
  return (fileName) => {
    const stem = fileName.replace(/\.[^.]+$/, "");
    for (const { id, pattern: code } of patterns) {
      const match = code.exec(stem);
      if (!match) continue;
      const number = /\d+/.exec(stem.slice(match.index + match[0].length));
      return { productId: id, order: number ? Number(number[0]) : 0 };
    }
    return { productId: null, order: 0 };
  };
}
