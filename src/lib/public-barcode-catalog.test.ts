import { describe, expect, it } from "vitest";
import { mapOpenFactsProduct } from "./public-barcode-catalog";

const source = {
  name: "Open Food Facts",
  host: "world.openfoodfacts.org",
  productPath: "https://world.openfoodfacts.org/product",
} as const;

describe("mapOpenFactsProduct", () => {
  it("maps a found catalog product", () => {
    expect(
      mapOpenFactsProduct(
        {
          status: 1,
          code: "8901207040337",
          product: {
            product_name: "Chyawanprash Awaleha",
            brands: "Dabur",
            quantity: "950 g",
            categories: "Chyawanprash",
            image_front_url: "https://images.openfoodfacts.org/images/products/890/120/704/0337/front_en.42.400.jpg",
            ingredients_text: "Amla and herbs",
            countries: "India",
          },
        },
        source,
        "8901207040337",
      ),
    ).toEqual({
      gtin: "8901207040337",
      name: "Chyawanprash Awaleha",
      brand: "Dabur",
      quantity: "950 g",
      category: "Chyawanprash",
      imageUrl: "https://images.openfoodfacts.org/images/products/890/120/704/0337/front_en.42.400.jpg",
      ingredients: "Amla and herbs",
      countries: "India",
      labels: null,
      sourceName: "Open Food Facts",
      sourceUrl: "https://world.openfoodfacts.org/product/8901207040337",
    });
  });

  it("rejects a missing product and an unsafe image", () => {
    expect(mapOpenFactsProduct({ status: 0 }, source, "8901207040337")).toBeNull();
    expect(
      mapOpenFactsProduct(
        {
          status: 1,
          product: {
            product_name: "Sample",
            image_url: "https://example.com/pack.jpg",
          },
        },
        source,
        "8901207040337",
      )?.imageUrl,
    ).toBeNull();
  });
});
