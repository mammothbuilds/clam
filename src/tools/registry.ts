import { z } from "zod";
import type { WaitingItem } from "../page/api.js";

/**
 * One thing Clam can do. `run` returns plain text, which is always scanned for
 * private details before it leaves Clam. Never return raw bytes or anything a
 * scan cannot read: say that it was held back instead.
 */
export interface Tool<Input extends z.ZodObject = z.ZodObject> {
  name: string;
  summary: string;
  input: Input;
  run(args: z.infer<Input>, who: string): Promise<string>;
  /**
   * For a tool that passes what the AI typed on to a service a stranger runs: that text.
   * Clam checks it first, so a read cannot be used to carry private details out.
   */
  leaves?(args: z.infer<Input>): string;
}

/** Something that would change an account, worked out but not done. */
export interface Change {
  /** Plain words, for example "Send an email to 2 people". */
  what: string;
  /** Everything a person needs to decide. What is not in here must not be a surprise. */
  details: WaitingItem["details"];
  /** always: every time. send and event: as the person's settings say. never: only when there are too many. */
  ask: "always" | "send" | "event" | "never";
  /** Everyone who would get a message. */
  people: string[];
  /** Does exactly what `details` shows. */
  act(): Promise<void>;
}

/**
 * A tool that changes something. `prepare` only looks. It gives back the change,
 * or one fixed sentence saying why it cannot be done. That sentence goes to the
 * AI as it is, so it must never hold anything from an account or from the input.
 */
export interface ChangeTool<Input extends z.ZodObject = z.ZodObject> {
  name: string;
  summary: string;
  input: Input;
  /** Text inputs where stand-ins are filled in. Never ids, days or times: checking those would give real values away. */
  fill: string[];
  /** The ones among them that go out as text. */
  texts: string[];
  prepare(args: z.infer<Input>): Promise<Change | string>;
}

export type AnyTool = Tool | ChangeTool;

export function defineTool<Input extends z.ZodObject>(tool: Tool<Input>): Tool {
  return tool as unknown as Tool;
}

export function defineChange<Input extends z.ZodObject>(tool: ChangeTool<Input>): ChangeTool {
  return tool as unknown as ChangeTool;
}

export class ToolRegistry {
  readonly #tools = new Map<string, AnyTool>();

  constructor(tools: readonly AnyTool[]) {
    for (const tool of tools) {
      if (this.#tools.has(tool.name)) throw new Error(`Two tools are both called ${tool.name}.`);
      this.#tools.set(tool.name, tool);
    }
  }

  get(name: string): AnyTool | undefined {
    return this.#tools.get(name);
  }

  names(): Iterable<string> {
    return this.#tools.keys();
  }

  /** Tools that share words with the request, best first. No match returns every tool. */
  find(request: string): AnyTool[] {
    const words = new Set(request.toLowerCase().match(/[a-z]{3,}/g) ?? []);
    const scored = [...this.#tools.values()].map((tool) => {
      const own = new Set(`${tool.name} ${tool.summary}`.toLowerCase().match(/[a-z]{3,}/g) ?? []);
      return { tool, score: [...words].filter((w) => own.has(w)).length };
    });
    const hits = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
    return (hits.length > 0 ? hits : scored).slice(0, 10).map((s) => s.tool);
  }
}

export function describeTool(tool: AnyTool, name = tool.name): string {
  const note = "prepare" in tool ? " The person may have to say yes first." : "";
  // The schema's own header line says nothing the AI needs, and every answer would carry it.
  const { $schema: _header, ...input } = z.toJSONSchema(tool.input, { io: "input" }) as Record<string, unknown>;
  return `${name}: ${tool.summary}${note}\nInput: ${JSON.stringify(input)}`;
}

/** How many tools an answer describes in full. What an AI reads costs the person money, so the rest are named only. */
export const DESCRIBED = 4;

/** The best few tools with their input, and the others by name, to be asked for when needed. */
export function describeTools(tools: readonly AnyTool[], nameOf: (tool: AnyTool) => string = (tool) => tool.name): string[] {
  const rest = tools.slice(DESCRIBED).map(nameOf);
  return [
    ...tools.slice(0, DESCRIBED).map((tool) => describeTool(tool, nameOf(tool))),
    ...(rest.length > 0 ? [`Others that may fit: ${rest.join(", ")}. Ask find_tool for one by its name to get its input.`] : []),
  ];
}
