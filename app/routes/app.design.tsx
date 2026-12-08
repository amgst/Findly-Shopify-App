import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getShopAccount } from "../lib/accounts.server";
import { designData } from "../lib/dashboard.server";
import { handleLocatorAction } from "../lib/locations.server";
import { DesignEditor } from "../components/DesignEditor";
import {
  FileUploadError,
  decodePinPng,
  uploadPinToShopifyFiles,
} from "../lib/shopify-files.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const { locator } = await getShopAccount(session.shop);
  return designData(locator);
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const { locator } = await getShopAccount(session.shop);
  const form = await request.formData();
  if (form.get("intent") === "upload_pin") {
    const scopes = (session.scope ?? "").split(",").map((s) => s.trim());
    if (!scopes.includes("write_files"))
      return {
        error:
          "Findly needs permission to upload files. Reload the app and approve the updated permissions, then try again.",
      };
    try {
      const png = decodePinPng(String(form.get("image") ?? ""));
      return { pinUrl: await uploadPinToShopifyFiles(admin.graphql, png) };
    } catch (e) {
      if (e instanceof FileUploadError) return { error: e.message };
      console.error(e);
      return { error: "The image could not be uploaded. Please try again." };
    }
  }
  return handleLocatorAction(locator, form);
};

export default function Design() {
  const data = useLoaderData<typeof loader>();
  return (
    <s-page inlineSize="large" heading="Design">
      <DesignEditor {...data} pinUpload="shopify" />
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
