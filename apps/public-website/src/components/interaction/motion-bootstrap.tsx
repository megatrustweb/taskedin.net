import { marketingBannerDismissedKey } from "../shell/marketing-banner-preference";

const motionBootstrapScript = `try{document.documentElement.dataset.motionBootstrap=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"disabled":"enabled"}catch{document.documentElement.dataset.motionBootstrap="disabled"}try{window.setTimeout(function(){if(document.documentElement.dataset.motionBootstrap==="enabled")document.documentElement.dataset.motionBootstrap="disabled"},3000)}catch{}try{document.documentElement.dataset.marketingBannerDismissed=window.location.pathname!=="/admin-preview"&&window.sessionStorage.getItem(${JSON.stringify(marketingBannerDismissedKey)})==="true"?"true":"false"}catch{document.documentElement.dataset.marketingBannerDismissed="false"}`;

export function MotionBootstrap({ nonce }: Readonly<{ nonce?: string }>) {
  return (
    <script
      dangerouslySetInnerHTML={{ __html: motionBootstrapScript }}
      id="taskedin-motion-bootstrap"
      nonce={nonce}
    />
  );
}
