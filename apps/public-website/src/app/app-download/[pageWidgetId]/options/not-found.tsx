import { downloadSite, renderDownloadPage } from "../../download-site";

export default async function AppDownloadOptionsNotFound() {
  return renderDownloadPage(await downloadSite(), { state: "not-found" });
}
