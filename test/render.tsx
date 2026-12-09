import { render, renderHook, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

import type { Container } from "@/core/container";
import { Providers } from "@/core/providers";

import { FakeAccessRepository } from "./fakes/fake-access-repository";
import { FakeAdminAuthRepository } from "./fakes/fake-admin-auth-repository";
import { FakeCaptchaProvider } from "./fakes/fake-captcha-provider";
import { FakeCatalogRepository } from "./fakes/fake-catalog-repository";
import { FakeCheckoutRepository } from "./fakes/fake-checkout-repository";
import { FakeCustomPlansRepository } from "./fakes/fake-custom-plans-repository";
import { FakeDashboardRepository } from "./fakes/fake-dashboard-repository";
import { FakeDirectAccessRepository } from "./fakes/fake-direct-access-repository";
import { FakeHealthRepository } from "./fakes/fake-health-repository";
import { FakeMediaEngine } from "./fakes/fake-media-engine";
import { FakeKeysRepository } from "./fakes/fake-keys-repository";
import { FakeOrdersRepository } from "./fakes/fake-orders-repository";
import { FakePaymentWidget } from "./fakes/fake-payment-widget";
import { FakePlaybackRepository } from "./fakes/fake-playback-repository";
import { FakePlansEditorRepository } from "./fakes/fake-plans-editor-repository";
import { FakeProductsRepository } from "./fakes/fake-products-repository";
import { FakeStudentRepository } from "./fakes/fake-student-repository";
import { FakeVideoUploader } from "./fakes/fake-video-uploader";
import { FakeVideosRepository } from "./fakes/fake-videos-repository";

/** Contenedor de fakes por defecto: cada fake nuevo de test/fakes/ se agrega aquí. */
export function emptyContainer(): Container {
  return {
    access: new FakeAccessRepository(),
    adminAuth: new FakeAdminAuthRepository(),
    captcha: new FakeCaptchaProvider(),
    catalog: new FakeCatalogRepository(),
    checkout: new FakeCheckoutRepository(),
    customPlans: new FakeCustomPlansRepository(),
    dashboard: new FakeDashboardRepository(),
    directAccess: new FakeDirectAccessRepository(),
    health: new FakeHealthRepository(),
    mediaEngine: new FakeMediaEngine(),
    orders: new FakeOrdersRepository(),
    keys: new FakeKeysRepository(),
    paymentWidget: new FakePaymentWidget(),
    playback: new FakePlaybackRepository(),
    plansEditor: new FakePlansEditorRepository(),
    products: new FakeProductsRepository(),
    student: new FakeStudentRepository(),
    videos: new FakeVideosRepository(),
    videoUploader: new FakeVideoUploader(),
  };
}

/** Renderiza con el contenedor de fakes; la prueba solo pasa los puertos que usa. */
export function renderWithContainer(
  ui: ReactElement,
  fakes: Partial<Container> = {},
  options?: Omit<RenderOptions, "wrapper">,
) {
  const container: Container = { ...emptyContainer(), ...fakes };
  return render(ui, {
    wrapper: ({ children }) => <Providers container={container}>{children}</Providers>,
    ...options,
  });
}

/** `renderHook` con el contenedor de fakes, para los hooks de ui/ que leen el contenedor. */
export function renderHookWithContainer<Result>(
  hook: () => Result,
  fakes: Partial<Container> = {},
) {
  const container: Container = { ...emptyContainer(), ...fakes };
  return renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <Providers container={container}>{children}</Providers>
    ),
  });
}
