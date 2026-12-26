import { GoogleAuth } from "google-auth-library";

// Only the server imports this module. An unrelated gcloud login is never enough
// to opt a deployment in to sending applicants' data to Google.
export function vertexConfig() {
  const key = process.env.VERTEX_AI_API_KEY?.trim();
  const project = process.env.VERTEX_AI_PROJECT?.trim();
  if (!key && !project) return;
  const location = process.env.VERTEX_AI_LOCATION?.trim() || "global";
  const model =
    process.env.VERTEX_AI_MODEL?.trim() || (key ? "gemini-3-flash-preview" : "gemini-3.5-flash");
  if (!/^gemini-[a-z0-9.-]+$/.test(model) || !/^[a-z0-9-]+$/.test(location)) return;
  const suffix = "/publishers/google/models/" + model + ":generateContent";
  if (key) return { key, url: "https://aiplatform.googleapis.com/v1" + suffix };
  if (!project || !/^[a-z0-9-]+$/.test(project)) return;
  const prefix = location === "global" ? "" : location + "-";
  return {
    key: undefined,
    url:
      "https://" +
      prefix +
      "aiplatform.googleapis.com/v1/projects/" +
      project +
      "/locations/" +
      location +
      suffix,
  };
}
export type VertexConfig = NonNullable<ReturnType<typeof vertexConfig>>;
let auth: GoogleAuth | undefined;
async function headers(config: VertexConfig) {
  const out = new Headers({ "Content-Type": "application/json" });
  if (config.key) out.set("x-goog-api-key", config.key);
  else {
    auth ??= new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
    const credentials = await auth.getRequestHeaders(config.url);
    const bearer = credentials.get("authorization");
    if (!bearer) throw Error("Missing Google authorization");
    out.set("authorization", bearer);
  }
  return out;
}

// The key and provider errors must stay out of URLs, client responses and logs.
export async function generateJson(
  config: VertexConfig,
  instruction: string,
  data: object,
  schema: object,
  transport = fetch,
): Promise<unknown> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(Error("Generation timed out"));
    }, 45000);
  });
  try {
    const requestHeaders = await Promise.race([headers(config), deadline]);
    const response = await transport(config.url, {
      method: "POST",
      headers: requestHeaders,
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: "user", parts: [{ text: JSON.stringify(data) }] }],
        generationConfig: {
          maxOutputTokens: 6000,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
      }),
    });
    if (!response.ok) throw Error("Vertex request failed");
    const result = (await response.json()).candidates?.[0];
    if (result?.finishReason !== "STOP" || !Array.isArray(result.content?.parts))
      throw Error("Incomplete generation");
    const output = result.content.parts
      .filter((part: { thought?: boolean }) => !part.thought)
      .map((part: { text?: string }) => part.text)
      .join("");
    return JSON.parse(output);
  } finally {
    clearTimeout(timer);
  }
}
