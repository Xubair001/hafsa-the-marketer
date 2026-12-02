import { removeTestProducts } from "./global-setup";

export default function globalTeardown() {
  removeTestProducts();
}
