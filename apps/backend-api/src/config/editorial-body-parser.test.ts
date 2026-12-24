import "reflect-metadata";
import { Body, Controller, Module, Post } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { expect, it } from "vitest";
import { editorialSnapshotBytes, registerEditorialParser } from "./editorial-body-parser.js";

@Controller("cms")
class ParserFixture {
  @Post(":kind/:id/:action")
  size(@Body() body?: { content?: string }) {
    return { length: body?.content?.length ?? 0 };
  }
}

@Module({ controllers: [ParserFixture] })
class ParserTestModule {}

it("accepts grouped edits only on editorial and private preview writes and retains normal limits", async () => {
  const app = await NestFactory.create<NestExpressApplication>(ParserTestModule, { logger: false });
  try {
    app.setGlobalPrefix("api/v1");
    registerEditorialParser(app, "api/v1");
    await app.listen(0, "127.0.0.1");
    const base = (await app.getUrl()) + "/api/v1/cms/";
    const id = "829d49b1-8c66-4dd0-a078-381bbbbd6372";
    const send = (route: string, size: number, type = "application/json; charset=utf-8") =>
      fetch(base + route, {
        method: "POST",
        headers: { "Content-Type": type },
        body: JSON.stringify({ content: "a".repeat(size) })
      });
    const grouped = 125000;
    const page = "pages/" + id + "/editorial";
    for (const route of [
      page,
      "templates/" + id + "/editorial",
      "pages/" + id + "/private-preview"
    ]) {
      const response = await send(route, grouped);
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ length: grouped });
    }
    const other = "pages/" + id + "/publish";
    expect(await (await send(other, 20)).json()).toEqual({ length: 20 });
    expect((await send(other, grouped)).status).toBe(413);
    expect((await send(page, editorialSnapshotBytes + 1)).status).toBe(413);
    expect(await (await send(page, 10, "text/plain")).json()).toEqual({ length: 0 });
  } finally {
    await app.close();
  }
});
