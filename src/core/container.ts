import type { AxiosInstance } from "axios";

import type { AccessRepository } from "@/features/access/application/ports";
import { HttpAccessRepository } from "@/features/access/infrastructure/http-access-repository";
import type { AdminAuthRepository } from "@/features/admin/auth/application/ports";
import { HttpAdminAuthRepository } from "@/features/admin/auth/infrastructure/http-admin-auth-repository";
import type { VideosRepository, VideoUploader } from "@/features/admin/videos/application/ports";
import { HttpVideosRepository } from "@/features/admin/videos/infrastructure/http-videos-repository";
import { TusVideoUploader } from "@/features/admin/videos/infrastructure/tus-video-uploader";
import type { DashboardRepository } from "@/features/admin/dashboard/application/ports";
import { HttpDashboardRepository } from "@/features/admin/dashboard/infrastructure/http-dashboard-repository";
import type { DirectAccessRepository } from "@/features/admin/direct-access/application/ports";
import { HttpDirectAccessRepository } from "@/features/admin/direct-access/infrastructure/http-direct-access-repository";
import type { CustomPlansRepository } from "@/features/admin/custom-plans/application/ports";
import { HttpCustomPlansRepository } from "@/features/admin/custom-plans/infrastructure/http-custom-plans-repository";
import type { OrdersRepository } from "@/features/admin/orders/application/ports";
import { HttpOrdersRepository } from "@/features/admin/orders/infrastructure/http-orders-repository";
import type { KeysRepository } from "@/features/admin/keys/application/ports";
import { HttpKeysRepository } from "@/features/admin/keys/infrastructure/http-keys-repository";
import type { PlansEditorRepository } from "@/features/admin/plans-editor/application/ports";
import { HttpPlansEditorRepository } from "@/features/admin/plans-editor/infrastructure/http-plans-editor-repository";
import type { ProductsRepository } from "@/features/admin/products/application/ports";
import { HttpProductsRepository } from "@/features/admin/products/infrastructure/http-products-repository";
import type { CatalogRepository } from "@/features/catalog/application/ports";
import { HttpCatalogRepository } from "@/features/catalog/infrastructure/http-catalog-repository";
import type { CheckoutRepository, PaymentWidget } from "@/features/checkout/application/ports";
import { HttpCheckoutRepository } from "@/features/checkout/infrastructure/http-checkout-repository";
import { WompiPaymentWidget } from "@/features/checkout/infrastructure/wompi-payment-widget";
import type { MediaEngine, PlaybackRepository } from "@/features/player/application/ports";
import { HlsMediaEngine } from "@/features/player/infrastructure/hls-media-engine";
import { HttpPlaybackRepository } from "@/features/player/infrastructure/http-playback-repository";
import type { HealthPort } from "@/features/health/application/get-health";
import { HealthHttpRepository } from "@/features/health/infrastructure/health-http-repository";
import type { StudentRepository } from "@/features/student/application/ports";
import { HttpStudentRepository } from "@/features/student/infrastructure/http-student-repository";
import type { CaptchaProvider } from "@/shared/domain/ports";
import { TurnstileCaptchaProvider } from "@/shared/infrastructure/captcha/turnstile-captcha-provider";
import { createHttpClient } from "@/shared/infrastructure/http/client";
import { publicEnv } from "@/shared/infrastructure/public-env";

// Puertos que el composition root entrega a la UI. Cada feature agrega el suyo y su
// implementación en createContainer() (guía front §2.4).
export type Container = {
  access: AccessRepository;
  adminAuth: AdminAuthRepository;
  captcha: CaptchaProvider;
  catalog: CatalogRepository;
  checkout: CheckoutRepository;
  customPlans: CustomPlansRepository;
  dashboard: DashboardRepository;
  directAccess: DirectAccessRepository;
  health: HealthPort;
  mediaEngine: MediaEngine;
  orders: OrdersRepository;
  keys: KeysRepository;
  paymentWidget: PaymentWidget;
  playback: PlaybackRepository;
  plansEditor: PlansEditorRepository;
  products: ProductsRepository;
  student: StudentRepository;
  videos: VideosRepository;
  videoUploader: VideoUploader;
};

// El cliente HTTP usa rutas relativas: el navegador siempre habla con el proxy /api/v1 de
// Next (next.config.ts), nunca directo con el back (evita CORS y expone solo una cookie).
export function createContainer(http: AxiosInstance = createHttpClient("")): Container {
  return {
    access: new HttpAccessRepository(http),
    adminAuth: new HttpAdminAuthRepository(http),
    captcha: new TurnstileCaptchaProvider(publicEnv.turnstileSiteKey),
    catalog: new HttpCatalogRepository(http),
    checkout: new HttpCheckoutRepository(http),
    customPlans: new HttpCustomPlansRepository(http),
    dashboard: new HttpDashboardRepository(http),
    directAccess: new HttpDirectAccessRepository(http),
    health: new HealthHttpRepository(http),
    mediaEngine: new HlsMediaEngine(),
    orders: new HttpOrdersRepository(http),
    keys: new HttpKeysRepository(http),
    paymentWidget: new WompiPaymentWidget(),
    playback: new HttpPlaybackRepository(http),
    plansEditor: new HttpPlansEditorRepository(http),
    products: new HttpProductsRepository(http),
    student: new HttpStudentRepository(http),
    videos: new HttpVideosRepository(http),
    videoUploader: new TusVideoUploader(),
  };
}
