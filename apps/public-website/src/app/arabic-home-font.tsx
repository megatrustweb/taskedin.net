import type { SupportedLanguage } from "../lib/types";
import { notoSansArabic } from "./fonts";

// Only used when there are no compiled font hints. With preload in place,
// let the browser match the faces without a second FontFaceSet.load pass.
const prepareArabicFont = `(function(){
  var fonts=document.fonts;
  if(!fonts||!fonts.load||document.documentElement.style.getPropertyValue("--font-arabic"))return;
  try{
    fonts.load("16px "+document.currentScript.dataset.family,"ا1✓").catch(function(){});
  }catch(e){}
})();`;

export function ArabicHomeFont({
  language,
  nonce,
  path
}: Readonly<{ language: SupportedLanguage; nonce?: string; path: string | null }>) {
  if (language !== "ar" || (path !== "/" && path !== "/ar") || !nonce) return null;

  const family = notoSansArabic.style.fontFamily.split(",")[0]?.trim();
  if (!family) return null;

  return (
    <script data-family={family} nonce={nonce}>
      {prepareArabicFont}
    </script>
  );
}
