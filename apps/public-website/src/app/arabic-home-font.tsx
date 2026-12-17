import type { SupportedLanguage } from "../lib/types";
import { notoSansArabic } from "./fonts";

// The Arabic Home uses Arabic text, Latin digits and symbols. Each Unicode
// subset currently shares its file across the four registered weights. Keep
// next/font's adjusted, visible fallback until those files can swap together.
const prepareArabicFont = `(function(){
  var fonts=document.fonts,style=document.documentElement.style,key="--font-arabic";
  if(!fonts||!fonts.load||style.getPropertyValue(key))return;
  var data=document.currentScript.dataset,timer,pending;
  function release(){
    clearTimeout(timer);
    if(pending&&style.getPropertyValue(key)===pending)style.removeProperty(key);
    pending=null;
  }
  try{
    var ready=fonts.load("16px "+data.family,"ا1✓");
    timer=setTimeout(release,4000);
    style.setProperty(key,data.fallback);
    pending=style.getPropertyValue(key);
    ready.then(release,release);
  }catch(e){release()}
})();`;

export function ArabicHomeFont({
  language,
  nonce,
  path
}: Readonly<{ language: SupportedLanguage; nonce?: string; path: string | null }>) {
  if (language !== "ar" || (path !== "/" && path !== "/ar") || !nonce) return null;

  const [family, ...fallbacks] = notoSansArabic.style.fontFamily.split(",");
  const fallback = fallbacks.join(",").trim();
  if (!family || !fallback) return null;

  return (
    <script data-family={family.trim()} data-fallback={fallback} nonce={nonce}>
      {prepareArabicFont}
    </script>
  );
}
