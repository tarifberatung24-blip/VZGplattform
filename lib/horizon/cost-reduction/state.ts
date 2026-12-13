export type CostReductionState = {
  ok: boolean
  caseId: string | null
  uploadedCount: number
  missingFactKeys: string[]
  urgent: boolean
  error: "invalid" | "consent" | "unauthorized" | "create_failed" | "upload_failed" | null
}

export const initialCostReductionState: CostReductionState = {
  ok: false,
  caseId: null,
  uploadedCount: 0,
  missingFactKeys: [],
  urgent: false,
  error: null,
}

export type UpdateCostReductionDetailsState = {
  ok: boolean
  missingFactKeys: string[]
  error: "invalid" | "unauthorized" | "not_energy_request" | "save_failed" | null
}

export const initialUpdateCostReductionDetailsState: UpdateCostReductionDetailsState = {
  ok: false,
  missingFactKeys: [],
  error: null,
}
