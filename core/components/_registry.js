import * as ProductHeroComponent from "./ProductHero/component.js";
import * as ProductHeroSchema from "./ProductHero/schema.js";
import * as KineticHookComponent from "./KineticHook/component.js";
import * as KineticHookSchema from "./KineticHook/schema.js";
import * as EndCardCTAComponent from "./EndCardCTA/component.js";
import * as EndCardCTASchema from "./EndCardCTA/schema.js";
import * as PhotoKenBurnsComponent from "./PhotoKenBurns/component.js";
import * as PhotoKenBurnsSchema from "./PhotoKenBurns/schema.js";
import * as BenefitCardsComponent from "./BenefitCards/component.js";
import * as BenefitCardsSchema from "./BenefitCards/schema.js";
import * as FeatureCalloutComponent from "./FeatureCallout/component.js";
import * as FeatureCalloutSchema from "./FeatureCallout/schema.js";
import * as BeforeAfterComponent from "./BeforeAfter/component.js";
import * as BeforeAfterSchema from "./BeforeAfter/schema.js";
import * as PriceTagComponent from "./PriceTag/component.js";
import * as PriceTagSchema from "./PriceTag/schema.js";
import * as StarRatingComponent from "./StarRating/component.js";
import * as StarRatingSchema from "./StarRating/schema.js";
import * as StepFlowComponent from "./StepFlow/component.js";
import * as StepFlowSchema from "./StepFlow/schema.js";
import * as BackgroundsComponent from "./Backgrounds/component.js";
import * as BackgroundsSchema from "./Backgrounds/schema.js";
import * as BadgeLoopComponent from "./BadgeLoop/component.js";
import * as BadgeLoopSchema from "./BadgeLoop/schema.js";
import * as LogoRevealComponent from "./LogoReveal/component.js";
import * as LogoRevealSchema from "./LogoReveal/schema.js";
import * as SceneStageComponent from "./SceneStage/component.js";
import * as SceneStageSchema from "./SceneStage/schema.js";
import * as CaptionsComponent from "./Captions/component.js";
import * as CaptionsSchema from "./Captions/schema.js";
import * as PixelCharacterComponent from "./PixelCharacter/component.js";
import * as PixelCharacterSchema from "./PixelCharacter/schema.js";
import * as TransitionsComponent from "./Transitions/component.js";
import * as TransitionsSchema from "./Transitions/schema.js";

function entry(component, schema) {
  return { ...component, defaultProps: schema.defaultProps, validate: schema.validate };
}

/** Standard component registry (16 components, including SceneStage). */
export const registry = {
  ProductHero: entry(ProductHeroComponent, ProductHeroSchema),
  KineticHook: entry(KineticHookComponent, KineticHookSchema),
  EndCardCTA: entry(EndCardCTAComponent, EndCardCTASchema),
  PhotoKenBurns: entry(PhotoKenBurnsComponent, PhotoKenBurnsSchema),
  BenefitCards: entry(BenefitCardsComponent, BenefitCardsSchema),
  FeatureCallout: entry(FeatureCalloutComponent, FeatureCalloutSchema),
  BeforeAfter: entry(BeforeAfterComponent, BeforeAfterSchema),
  PriceTag: entry(PriceTagComponent, PriceTagSchema),
  StarRating: entry(StarRatingComponent, StarRatingSchema),
  StepFlow: entry(StepFlowComponent, StepFlowSchema),
  Transitions: entry(TransitionsComponent, TransitionsSchema),
  PixelCharacter: entry(PixelCharacterComponent, PixelCharacterSchema),
  Captions: entry(CaptionsComponent, CaptionsSchema),
  Backgrounds: entry(BackgroundsComponent, BackgroundsSchema),
  BadgeLoop: entry(BadgeLoopComponent, BadgeLoopSchema),
  LogoReveal: entry(LogoRevealComponent, LogoRevealSchema),
  SceneStage: entry(SceneStageComponent, SceneStageSchema),
};

export default registry;
