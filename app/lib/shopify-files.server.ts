// Uploads a small image to the shop's Shopify Files (Content > Files) and
// returns its CDN URL. Requires the write_files access scope.
//
// Flow: stagedUploadsCreate -> POST the bytes to the staged target ->
// fileCreate -> poll until the file is READY and has a URL.

type AdminGraphql = (
  query: string,
  options?: { variables?: Record<string, unknown> },
) => Promise<Response>;

export class FileUploadError extends Error {}

const MAX_PIN_BYTES = 512 * 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

const STAGED_UPLOADS_CREATE = `#graphql
  mutation PinStagedUpload($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets {
        url
        resourceUrl
        parameters { name value }
      }
      userErrors { field message }
    }
  }`;

const FILE_CREATE = `#graphql
  mutation PinFileCreate($files: [FileCreateInput!]!) {
    fileCreate(files: $files) {
      files { id fileStatus }
      userErrors { field message }
    }
  }`;

const FILE_STATUS = `#graphql
  query PinFileStatus($id: ID!) {
    node(id: $id) {
      ... on MediaImage {
        fileStatus
        image { url }
        fileErrors { message }
      }
    }
  }`;

async function run<T>(
  graphql: AdminGraphql,
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const res = await graphql(query, { variables });
  const json = (await res.json()) as { data?: T; errors?: { message?: string }[] };
  if (!json.data) {
    const msg = json.errors?.map((e) => e.message).join("; ") || "";
    if (/access denied|scope/i.test(msg))
      throw new FileUploadError(
        "Findly needs permission to upload files. Reload the app and approve the updated permissions, then try again.",
      );
    throw new Error(`Shopify API error: ${msg || res.status}`);
  }
  return json.data;
}

/** Decodes a `data:image/png;base64,...` URL made by the pin picker. */
export function decodePinPng(dataUrl: string): Uint8Array<ArrayBuffer> {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) throw new FileUploadError("Upload a PNG, JPEG, WebP, or SVG image.");
  const bytes = Uint8Array.from(Buffer.from(m[1], "base64"));
  if (bytes.length > MAX_PIN_BYTES)
    throw new FileUploadError("That image is too large. Try a simpler icon.");
  if (!PNG_MAGIC.every((b, i) => bytes[i] === b))
    throw new FileUploadError("That image could not be read. Try another file.");
  return bytes;
}

export async function uploadPinToShopifyFiles(
  graphql: AdminGraphql,
  png: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const filename = "findly-map-pin.png";

  const staged = await run<{
    stagedUploadsCreate: {
      stagedTargets: {
        url: string;
        resourceUrl: string;
        parameters: { name: string; value: string }[];
      }[];
      userErrors: { message: string }[];
    };
  }>(graphql, STAGED_UPLOADS_CREATE, {
    input: [
      {
        filename,
        mimeType: "image/png",
        resource: "IMAGE",
        httpMethod: "POST",
        fileSize: String(png.length),
      },
    ],
  });
  const target = staged.stagedUploadsCreate.stagedTargets[0];
  if (!target || staged.stagedUploadsCreate.userErrors.length)
    throw new Error(
      `stagedUploadsCreate: ${JSON.stringify(staged.stagedUploadsCreate.userErrors)}`,
    );

  // The signed form fields must come first; the file goes last.
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append("file", new Blob([png], { type: "image/png" }), filename);
  const put = await fetch(target.url, { method: "POST", body: form });
  if (!put.ok) throw new Error(`Staged upload failed: HTTP ${put.status}`);

  const created = await run<{
    fileCreate: {
      files: { id: string; fileStatus: string }[];
      userErrors: { message: string }[];
    };
  }>(graphql, FILE_CREATE, {
    files: [
      {
        originalSource: target.resourceUrl,
        contentType: "IMAGE",
        filename,
        alt: "Store locator map pin",
        duplicateResolutionMode: "APPEND_UUID",
      },
    ],
  });
  const file = created.fileCreate.files[0];
  if (!file || created.fileCreate.userErrors.length)
    throw new FileUploadError(
      created.fileCreate.userErrors.map((e) => e.message).join(" ") ||
        "Shopify could not save that image.",
    );

  // Files are processed asynchronously; small images are usually ready in
  // a second or two.
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 500 : 1000));
    const status = await run<{
      node: {
        fileStatus: string;
        image: { url: string } | null;
        fileErrors: { message: string }[];
      } | null;
    }>(graphql, FILE_STATUS, { id: file.id });
    const n = status.node;
    if (n?.fileStatus === "FAILED")
      throw new FileUploadError(
        n.fileErrors.map((e) => e.message).join(" ") ||
          "Shopify could not process that image. Try another file.",
      );
    if (n?.fileStatus === "READY" && n.image?.url) return n.image.url;
  }
  throw new FileUploadError(
    "Shopify is still processing the image. Try again in a moment.",
  );
}
