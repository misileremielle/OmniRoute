import { isReservedComboName } from "@/lib/combos/autoNames";
import { getRequestedModelEndpointMismatch } from "@/lib/providerModels/modelEndpointGuard";
import { validateResolvedAutoComboAccess, type ApiKeyMetadata } from "@/shared/utils/apiKeyPolicy";
import { getComboForModel } from "../../services/model";
import { createVirtualAutoCombo, type AutoRoutingState } from "../autoRouting";

export function getChatEndpointMismatch(model: string) {
  return isReservedComboName(model) ? null : getRequestedModelEndpointMismatch(model, "chat");
}

/**
 * A stored combo for the model. "auto/fast" also matches a stored "auto/best-fast" or "auto/fast":
 * parseModel splits "auto/fast" into provider "auto", which is not a real provider.
 */
async function findStoredCombo(modelStr: string) {
  const exact = await getComboForModel(modelStr);
  if (exact || !modelStr.startsWith("auto/")) return exact;
  const suffix = modelStr.slice(5);
  for (const candidate of [`auto/best-${suffix}`, `auto/${suffix}`]) {
    const combo = await getComboForModel(candidate);
    if (combo) return combo;
  }
  return null;
}

export async function resolveChatCombo(
  request: Request,
  apiKeyInfo: ApiKeyMetadata | null,
  autoRouting: AutoRoutingState,
  routing: { modelStr: string }
) {
  const { modelStr } = routing;
  const isVirtualAutoCombo = autoRouting.recognizedBuiltInAuto;
  const storedCombo = isVirtualAutoCombo ? null : await findStoredCombo(modelStr);

  const combo = await createVirtualAutoCombo(autoRouting, storedCombo, apiKeyInfo?.id);
  if (combo instanceof Response) return combo;
  if (combo) {
    const rejection = validateResolvedAutoComboAccess(request, apiKeyInfo, modelStr, combo.name);
    if (rejection) return rejection;
  }
  // Stored legacy routes use the selected combo name in target authorization.
  const comboPolicyName =
    combo && autoRouting.isAutoRouting && !isVirtualAutoCombo ? combo.name : modelStr;
  return { combo, comboPolicyName, isVirtualAutoCombo };
}

export function getRedirectComboPolicy(
  request: Request,
  apiKeyInfo: ApiKeyMetadata | null,
  model: string,
  resolved: { combo: { name: string }; isVirtualAutoCombo: boolean }
) {
  const { combo, isVirtualAutoCombo } = resolved;
  const isReservedModel = isReservedComboName(model);
  const autoModel = isVirtualAutoCombo && !isReservedModel ? combo.name : model;
  return {
    rejection: validateResolvedAutoComboAccess(request, apiKeyInfo, autoModel, combo.name),
    isStoredAutoCombo: isReservedModel && !isVirtualAutoCombo,
  };
}
