import { FakeOrdersRepository, sampleOrder } from "@/test/fakes/fake-orders-repository";

import { InvalidVoidReasonError } from "../../domain/order-actions";
import { voidOrder } from "./void-order";

it("anula con el motivo sin espacios de más", async () => {
  const orders = new FakeOrdersRepository({ orders: [sampleOrder()] });

  const result = await voidOrder(orders, {
    orderId: sampleOrder().id,
    status: "refunded",
    reason: "  Pidió reembolso  ",
  });

  expect(orders.voidCalls).toEqual([
    { id: sampleOrder().id, status: "refunded", reason: "Pidió reembolso" },
  ]);
  expect(result.order.status).toBe("refunded");
});

it("no llama a la API sin motivo", async () => {
  const orders = new FakeOrdersRepository({ orders: [sampleOrder()] });

  await expect(
    voidOrder(orders, { orderId: sampleOrder().id, status: "voided", reason: " " }),
  ).rejects.toThrow(InvalidVoidReasonError);
  expect(orders.voidCalls).toEqual([]);
});
