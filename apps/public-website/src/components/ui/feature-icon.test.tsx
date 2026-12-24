import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { BlockIcon } from "./block-icon";
import { FeatureIcon } from "./feature-icon";

it("renders extended feature icons with the same shape and size as the gallery before hydration", async () => {
  const props = { iconKey: "kanban", size: 22, strokeWidth: 1.8 } as const;
  const stream = await renderToReadableStream(<FeatureIcon {...props} />);
  await stream.allReady;
  const markup = await new Response(stream).text();
  expect(markup).toContain(renderToStaticMarkup(<BlockIcon {...props} />));
});
