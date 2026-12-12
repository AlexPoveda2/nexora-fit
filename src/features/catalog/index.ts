// API pública de catalog. Las páginas de src/app/ leen el catálogo con
// getServerContainer().catalog y pasan estos tipos como props a los componentes.
export type {
  Catalog,
  DirectAccessOffer,
  LevelName,
  PackOffer,
  PlanSummary,
  ProductRef,
} from "./domain/catalog";
export type {
  BlockType,
  FreeSample,
  LevelSummary,
  PublicPlan,
  SampleBlock,
  SampleDay,
  SyllabusGroup,
} from "./domain/public-plan";
export { BuyBar } from "./ui/buy-bar";
export { Contact } from "./ui/contact";
export { CustomPlan } from "./ui/custom-plan";
export { CustomPlanDiscount } from "./ui/custom-plan-discount";
export { DirectAccessHeader } from "./ui/direct-access-header";
export { DirectAccessSteps } from "./ui/direct-access-steps";
export { EquipmentList } from "./ui/equipment-list";
export { Faq } from "./ui/faq";
export { FreeSampleVideo } from "./ui/free-sample-video";
export { Hero } from "./ui/hero";
export { HowItWorks } from "./ui/how-it-works";
export { Includes } from "./ui/includes";
export { LevelCards } from "./ui/level-cards";
export { OfferCta } from "./ui/offer-cta";
export { PackBanner } from "./ui/pack-banner";
export { PlanCatalog, type PlanOffer } from "./ui/plan-catalog";
export { PlanHeader } from "./ui/plan-header";
export { Pricing } from "./ui/pricing";
export { SampleDayPreview } from "./ui/sample-day-preview";
export { SportCards } from "./ui/sport-cards";
export { Syllabus } from "./ui/syllabus";
export { TrainingContent } from "./ui/training-content";
