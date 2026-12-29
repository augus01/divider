import { createServer } from "node:http";
import { handle } from "./handler.ts";

createServer(handle).listen(Number(process.env.PORT ?? 4174), process.env.HOST ?? "127.0.0.1");
