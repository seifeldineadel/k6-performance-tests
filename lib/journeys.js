import { sleep, group } from "k6";
import { Trend, Counter } from "k6/metrics";
import { USERS } from "./config.js";
import * as api from "./api.js";

export const journeyDuration = new Trend("checkout_journey_duration", true);
export const ordersCreated = new Counter("orders_created");
export const ordersOutOfStock = new Counter("orders_out_of_stock");

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const think = (min = 0.5, max = 1.5) => sleep(min + Math.random() * (max - min));

/** Realistic traffic mix: most visitors browse, about 1 in 5 buys.
 *  Think time keeps the arrival pattern human rather than a tight loop. */
export function shopperJourney() {
  group("browse", () => {
    const items = api.listProducts();
    think();
    if (Math.random() < 0.4) api.listProducts(pick(["usb", "monitor", "key"]));
    if (items.length) api.getProduct(pick(items).id);
    think();
  });

  if (Math.random() < 0.2) checkoutJourney();
}

export function checkoutJourney() {
  group("checkout", () => {
    const start = Date.now();
    const token = api.login(pick(USERS));
    // Order only in-stock items with plenty of stock, so the run measures
    // speed rather than selling out mid-test.
    const res = api.createOrder(token, [{ productId: pick(["p1", "p2"]), quantity: 1 }]);
    if (res.status === 201) {
      ordersCreated.add(1);
      api.getOrder(token, res.json("id"));
    } else if (res.status === 409) {
      ordersOutOfStock.add(1);
    }
    journeyDuration.add(Date.now() - start);
    think(1, 2);
  });
}
