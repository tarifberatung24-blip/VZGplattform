export type VollmachtStorageArtifact = "draft" | "signed"

export function vollmachtStoragePath(input: {
  userId: string
  caseId: string
  documentId: string
  artifact: VollmachtStorageArtifact
}): string {
  return `${input.userId}/${input.caseId}/vollmacht/${input.documentId}/${input.artifact}.pdf`
}
