import type {
  OpenPaymentOptions,
  PaymentOutcome,
  PaymentWidget,
} from "@/features/checkout/application/ports";
import type { PaymentParams } from "@/features/checkout/domain/order";

/** Widget en memoria: guarda lo que se abrió y deja terminar la transacción desde la prueba. */
export class FakePaymentWidget implements PaymentWidget {
  readonly opened: PaymentParams[] = [];
  private onFinished?: (outcome: PaymentOutcome) => void;

  constructor(private readonly failWith?: Error) {}

  async open(params: PaymentParams, { onFinished }: OpenPaymentOptions): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.opened.push(params);
    this.onFinished = onFinished;
  }

  /** Simula que la persona terminó la transacción dentro del Widget. */
  finish(transactionId: string | null = "12345-1700000000-00000"): void {
    this.onFinished?.({ transactionId });
  }
}
