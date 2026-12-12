import { Asset } from "expo-asset";
import * as Sharing from "expo-sharing";
import { Alert, Linking, Platform } from "react-native";

// Point to your bundled PDF (or replace with a hosted HTTPS URL if preferred)
const POLICY_PDF_ASSET = require("../../assets/legal/documents.pdf");

export async function openOrDownloadPolicyPdf(
  mode: "view" | "download" = "view",
) {
  try {
    const asset = Asset.fromModule(POLICY_PDF_ASSET);
    await asset.downloadAsync();
    const uri = asset.localUri || asset.uri;

    if (!uri) {
      throw new Error("PDF file could not be loaded.");
    }

    if (Platform.OS === "web") {
      if (mode === "download") {
        const link = document.createElement("a");
        link.href = uri;
        link.download = "Terms-Privacy-and-Draw-Policy.pdf";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        window.open(uri, "_blank", "noopener,noreferrer");
      }
      return;
    }

    // Mobile (Android / iOS): open native viewer / save sheet
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: "Terms, Privacy & Draw Policy",
        UTI: "com.adobe.pdf",
      });
    } else {
      await Linking.openURL(uri);
    }
  } catch (error: any) {
    Alert.alert(
      "Document Unavailable",
      error?.message || "Could not open the policy PDF right now.",
    );
  }
}
