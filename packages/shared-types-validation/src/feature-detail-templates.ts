import { z } from "zod";

export const featureDetailLayoutSchema = z.enum(["v1", "v2", "v3"]);
export type FeatureDetailLayout = z.infer<typeof featureDetailLayoutSchema>;

export const featureDetailTemplates = [
  {
    layout: "v1",
    key: "feature_detail_template",
    nameAr: "V1 · صفحة المنتج المتوازنة",
    nameEn: "V1 · Balanced product page"
  },
  {
    layout: "v2",
    key: "feature_detail_template_v2",
    nameAr: "V2 · دليل استخدام الميزة",
    nameEn: "V2 · Feature guide"
  }
] as const satisfies readonly {
  layout: FeatureDetailLayout;
  key: string;
  nameAr: string;
  nameEn: string;
}[];
