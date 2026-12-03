import type { ComponentKind, ItemKind, ProductKind } from "./types";

export const ITEM_LABEL: Record<ItemKind, string> = {
  chapa: "Chapa metálica",
  placa: "Placa de circuito",
  bateria: "Bateria",
  carcaca: "Carcaça",
  placa_soldada: "Placa soldada",
  radio: "Rádio",
  lanterna: "Lanterna",
  controle: "Controle remoto",
  caixa: "Caixa",
  sucata: "Sucata",
};

/** Each product is assembled from exactly two components. */
export const RECIPES: Record<ProductKind, [ComponentKind, ComponentKind]> = {
  radio: ["carcaca", "placa_soldada"],
  lanterna: ["carcaca", "bateria"],
  controle: ["placa_soldada", "bateria"],
};

export const PRODUCT_LABEL: Record<ProductKind, string> = {
  radio: "Rádio",
  lanterna: "Lanterna",
  controle: "Controle",
};

const HEAVY: ItemKind[] = ["chapa", "caixa"];
export const isHeavy = (k: ItemKind) => HEAVY.includes(k);
export const isComponent = (k: ItemKind): k is ComponentKind =>
  k === "carcaca" || k === "placa_soldada" || k === "bateria";
export const isProduct = (k: ItemKind): k is ProductKind =>
  k === "radio" || k === "lanterna" || k === "controle";

/** Product made by two components (order-independent), or null. */
export function recipeFor(a: ItemKind, b: ItemKind): ProductKind | null {
  for (const [p, [x, y]] of Object.entries(RECIPES) as [ProductKind, [ComponentKind, ComponentKind]][]) {
    if ((a === x && b === y) || (a === y && b === x)) return p;
  }
  return null;
}
